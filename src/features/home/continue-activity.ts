import { findPathway } from "../anatomy-lab/pathways/content/catalogue";
import {
  isModuleAvailable,
  moduleStatus,
  resumeTarget,
  stepIds,
  type ModuleProgress,
  type PathwayProgress,
} from "../anatomy-lab/pathways/progress/model";
import { isAuthoredModule, STAGE_META, type StageKey } from "../anatomy-lab/pathways/schema";
import { stepTitle } from "../anatomy-lab/pathways/ui/progress-summary";
import {
  encounterFitsCase,
  isEncounterInProgress,
  isSavedGame,
} from "../case-challenge/encounter-validity";
import type { MedicalCase } from "../case-challenge/schema";

/*
 * "Pick up where you left off" on the home page: which of a student's saved
 * activities are genuinely resumable, how each is described, and in what order.
 * Pure — the server function gathers the rows, this decides.
 *
 * Sources, and why others are absent:
 *   - Clinical cases: the account copy of the encounter (case_encounters), started
 *     (past the hook) and not finished, and still valid for the published case.
 *   - Exam Generator: an in-progress attempt on a takeable exam with at least one
 *     answer or a moved position. Merely opening an exam is not progress.
 *   - Anatomy Lab guided pathways: a started, unfinished module.
 *   - OSCE stations are timed and keep their run only in the tab they ran in, and
 *     flashcard review has no session to resume (the queue is rebuilt from due
 *     cards), so neither can be resumed from here.
 */

export const CONTINUE_LIMIT = 3;

export type ResumeTarget =
  | { kind: "case"; caseId: string }
  | { kind: "exam"; examId: string }
  | { kind: "anatomy"; pathwayId: string; moduleId: string; stage: StageKey; stepId: string };

export interface ContinueItem {
  /** Stable across loads: `<kind>:<id>`. */
  key: string;
  kind: ResumeTarget["kind"];
  title: string;
  typeLabel: string;
  progressLabel: string;
  /** ISO time of the last saved activity. */
  lastActiveAt: string;
  resume: ResumeTarget;
}

export interface ContinueActivity {
  items: ContinueItem[];
  /** Whether the student has done anything before (decides the empty-state copy). */
  hasHistory: boolean;
  /** Sources that could not be read this time (shown as a quiet note). */
  unavailable: string[];
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- clinical cases

export interface CaseEncounterRow {
  caseId: string;
  game: unknown;
  updatedAt: string;
}

/** `definition` is the published case, or undefined when it is no longer published. */
export function caseItem(
  row: CaseEncounterRow,
  definition: MedicalCase | undefined,
): ContinueItem | null {
  if (!definition) return null;
  const game = row.game;
  if (!isSavedGame(game, row.caseId)) return null;
  if (!isEncounterInProgress(game) || !encounterFitsCase(game, definition)) return null;
  const actions = game.completedActions.length;
  const differential = game.differential.length;
  const progress = actions ? [plural(actions, "action") + " taken"] : ["Just started"];
  if (differential)
    progress.push(`${differential} ${differential === 1 ? "diagnosis" : "diagnoses"} considered`);
  return {
    key: `case:${row.caseId}`,
    kind: "case",
    title: definition.title,
    typeLabel: "Clinical case",
    progressLabel: progress.join(" · "),
    lastActiveAt: row.updatedAt,
    resume: { kind: "case", caseId: row.caseId },
  };
}

// ---------------------------------------------------------------- exam generator

export interface ExamAttemptRow {
  examId: string;
  title: string;
  /** exams.status: generating | ready | partial | failed */
  examStatus: string;
  /** exam_attempts.status: in_progress | submitted */
  attemptStatus: string;
  questionCount: number;
  answered: number;
  currentIndex: number;
  lastActiveAt: string;
}

export function examItem(row: ExamAttemptRow): ContinueItem | null {
  if (row.attemptStatus !== "in_progress") return null;
  if (row.examStatus !== "ready" && row.examStatus !== "partial") return null;
  if (row.questionCount <= 0) return null;
  if (row.answered === 0 && row.currentIndex === 0) return null;
  return {
    key: `exam:${row.examId}`,
    kind: "exam",
    title: row.title,
    typeLabel: "Practice exam",
    progressLabel: `${Math.min(row.answered, row.questionCount)} of ${row.questionCount} answered`,
    lastActiveAt: row.lastActiveAt,
    resume: { kind: "exam", examId: row.examId },
  };
}

// ---------------------------------------------------------------- anatomy pathways

function moduleLastActive(mp: ModuleProgress): string | undefined {
  const times = [
    mp.position?.at,
    mp.draft?.at,
    ...Object.values(mp.completedSteps),
    ...Object.values(mp.completedStages),
  ].filter((t): t is string => typeof t === "string" && !Number.isNaN(Date.parse(t)));
  return times.sort().at(-1);
}

/** The most recently studied unfinished module of a pathway, if any. */
export function anatomyItem(pp: PathwayProgress): ContinueItem | null {
  const pathway = findPathway(pp.pathwayId);
  if (!pathway) return null;
  const candidates: { item: ContinueItem; at: string }[] = [];
  for (const module of pathway.modules) {
    if (!isAuthoredModule(module) || !isModuleAvailable(module)) continue;
    const mp = pp.modules[module.id];
    if (!mp || moduleStatus(module, mp) !== "in-progress") continue;
    const ids = stepIds(module);
    const meaningful =
      (mp.position && ids.has(mp.position.stepId)) ||
      Object.keys(mp.completedSteps).some((id) => ids.has(id));
    if (!meaningful) continue;
    const target = resumeTarget(module, mp);
    const at = moduleLastActive(mp) ?? pp.updatedAt;
    const step = stepTitle(module, target.stepId);
    candidates.push({
      at,
      item: {
        key: `anatomy:${pathway.id}/${module.id}`,
        kind: "anatomy",
        title: module.title,
        typeLabel: "Anatomy Lab",
        progressLabel: [STAGE_META[target.stage].label, step].filter(Boolean).join(" · "),
        lastActiveAt: at,
        resume: {
          kind: "anatomy",
          pathwayId: pathway.id,
          moduleId: module.id,
          stage: target.stage,
          stepId: target.stepId,
        },
      },
    });
  }
  // The module the student was last in wins; otherwise the most recent.
  const last = candidates.find(
    (c) => c.item.resume.kind === "anatomy" && c.item.resume.moduleId === pp.lastModuleId,
  );
  if (last) return last.item;
  return candidates.sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.item ?? null;
}

// ---------------------------------------------------------------- selection

function timeOf(item: ContinueItem): number {
  const t = Date.parse(item.lastActiveAt);
  return Number.isNaN(t) ? -Infinity : t;
}

/** Resumable items, most recent first, at most `limit`. */
export function selectContinueItems(
  candidates: ReadonlyArray<ContinueItem | null>,
  limit = CONTINUE_LIMIT,
): ContinueItem[] {
  const seen = new Set<string>();
  return candidates
    .filter((item): item is ContinueItem => {
      if (!item || seen.has(item.key)) return false;
      seen.add(item.key);
      return true;
    })
    .sort((a, b) => timeOf(b) - timeOf(a) || a.key.localeCompare(b.key))
    .slice(0, Math.max(0, limit));
}

export type ContinueView = "loading" | "error" | "items" | "first-time" | "caught-up";

/** Which state the home section shows. */
export function continueView(
  state:
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; data: Pick<ContinueActivity, "items" | "hasHistory"> },
): ContinueView {
  if (state.status !== "ready") return state.status;
  if (state.data.items.length) return "items";
  return state.data.hasHistory ? "caught-up" : "first-time";
}

/** Where Resume goes (path + query), mirroring the typed links in the UI. */
export function resumeHref(target: ResumeTarget): string {
  switch (target.kind) {
    case "case":
      return `/cases/${encodeURIComponent(target.caseId)}`;
    case "exam":
      return `/exams/${encodeURIComponent(target.examId)}?mode=take`;
    case "anatomy":
      return (
        `/labs/anatomy/learn/${encodeURIComponent(target.pathwayId)}/${encodeURIComponent(target.moduleId)}` +
        `?stage=${encodeURIComponent(target.stage)}&step=${encodeURIComponent(target.stepId)}`
      );
  }
}

/** "Just now", "12 minutes ago", "Yesterday", "3 days ago", else a date. */
export function lastActiveLabel(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.max(0, Math.round((now - then) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(then).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(new Date(then).getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }),
  });
}
