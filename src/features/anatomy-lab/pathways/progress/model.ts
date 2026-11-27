import {
  isAuthoredModule,
  STAGES,
  type ModuleDef,
  type PathwayDef,
  type StageKey,
} from "../schema";

/**
 * Guided pathway progress — the ONLY anatomy learning data that is persisted.
 *
 * Stored: completed step/stage/module ids with timestamps, the resume location, the content
 * version, explicit resets and at most one minimal activity draft. Never stored: scores, wrong
 * answers, attempt histories, time-on-task, renderer state or anything about free exploration.
 */

export const PROGRESS_SCHEMA = 1;

/** JSON value (drafts are stored as plain JSON). */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export interface ResumePosition {
  stage: StageKey;
  stepId: string;
  /** When the student moved here (resolves resume position across devices). */
  at: string;
}

export interface ModuleProgress {
  moduleId: string;
  /** Content version the ids below were recorded against. */
  contentVersion: string;
  /** stepId → completion time. */
  completedSteps: Record<string, string>;
  /** Stage → completion time. Recorded once; replaying keeps it. */
  completedStages: Partial<Record<StageKey, string>>;
  completedAt?: string;
  /** Explicit reset: anything completed before this time no longer counts. */
  resetAt?: string;
  position?: ResumePosition;
  /** Minimal resumable draft for the current step (never Test Yourself responses). */
  draft?: { stepId: string; response: Json; at: string };
}

export interface PathwayProgress {
  pathwayId: string;
  contentVersion: string;
  modules: Record<string, ModuleProgress>;
  /** Most recently studied module (for Continue Learning). */
  lastModuleId?: string;
  /** Last meaningful update. */
  updatedAt: string;
}

export interface ProgressDoc {
  schema: typeof PROGRESS_SCHEMA;
  pathways: Record<string, PathwayProgress>;
}

export const emptyDoc = (): ProgressDoc => ({ schema: PROGRESS_SCHEMA, pathways: {} });

export const emptyModule = (m: ModuleDef): ModuleProgress => ({
  moduleId: m.id,
  contentVersion: m.version,
  completedSteps: {},
  completedStages: {},
});

export type Status = "not-started" | "in-progress" | "completed";
export const STATUS_LABEL: Record<Status, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
};

export function requiredSteps(m: ModuleDef, stage: StageKey): string[] {
  return (m.stages.find((s) => s.key === stage)?.steps ?? [])
    .filter((s) => s.required)
    .map((s) => s.id);
}

export function stepIds(m: ModuleDef): Set<string> {
  return new Set(m.stages.flatMap((s) => s.steps.map((x) => x.id)));
}

export function stageOfStep(m: ModuleDef, stepId: string): StageKey | undefined {
  return m.stages.find((s) => s.steps.some((x) => x.id === stepId))?.key;
}

export function isStepComplete(mp: ModuleProgress | undefined, stepId: string): boolean {
  return !!mp?.completedSteps[stepId];
}

export function stageStatus(m: ModuleDef, mp: ModuleProgress | undefined, stage: StageKey): Status {
  if (mp?.completedStages[stage]) return "completed";
  const ids = m.stages.find((s) => s.key === stage)?.steps.map((s) => s.id) ?? [];
  if (ids.some((id) => mp?.completedSteps[id]) || mp?.position?.stage === stage)
    return "in-progress";
  return "not-started";
}

export function moduleStatus(m: ModuleDef, mp: ModuleProgress | undefined): Status {
  if (mp?.completedAt) return "completed";
  if (!mp) return "not-started";
  if (Object.keys(mp.completedSteps).length || mp.position) return "in-progress";
  return "not-started";
}

/** Count of required steps completed in a stage (for stage cards). */
export function stageCounts(m: ModuleDef, mp: ModuleProgress | undefined, stage: StageKey) {
  const req = requiredSteps(m, stage);
  return { done: req.filter((id) => mp?.completedSteps[id]).length, total: req.length };
}

/**
 * Record a completed step and roll completion up to the stage and module. Idempotent: an
 * already-complete step keeps its original time and the same object is returned.
 */
export function completeStep(
  m: ModuleDef,
  mp: ModuleProgress,
  stepId: string,
  now: string,
): ModuleProgress {
  const stage = stageOfStep(m, stepId);
  if (!stage) return mp;
  let next = mp;
  if (!mp.completedSteps[stepId])
    next = { ...next, completedSteps: { ...next.completedSteps, [stepId]: now } };
  if (
    !next.completedStages[stage] &&
    requiredSteps(m, stage).every((id) => next.completedSteps[id])
  )
    next = { ...next, completedStages: { ...next.completedStages, [stage]: now } };
  if (!next.completedAt && STAGES.every((k) => next.completedStages[k]))
    next = { ...next, completedAt: now };
  return next;
}

/** Re-derive stage/module completion (after a merge or migration). Never removes completion. */
export function rollUp(m: ModuleDef, mp: ModuleProgress, now: string): ModuleProgress {
  let next = mp;
  for (const stage of STAGES) {
    const req = requiredSteps(m, stage);
    if (!next.completedStages[stage] && req.length && req.every((id) => next.completedSteps[id]))
      next = { ...next, completedStages: { ...next.completedStages, [stage]: now } };
  }
  if (!next.completedAt && STAGES.every((k) => next.completedStages[k]))
    next = { ...next, completedAt: now };
  return next;
}

export function setPosition(mp: ModuleProgress, pos: ResumePosition): ModuleProgress {
  if (mp.position?.stage === pos.stage && mp.position.stepId === pos.stepId) return mp;
  return { ...mp, position: pos };
}

/** Explicit reset: the only operation that removes completion. */
export function resetModule(m: ModuleDef, now: string): ModuleProgress {
  return { ...emptyModule(m), resetAt: now };
}

/** Pathway completion requires every authored, published module in the current version. */
export function pathwaySummary(p: PathwayDef, pp: PathwayProgress | undefined) {
  const authored = p.modules.filter(isAuthoredModule);
  const available = authored.filter((m) => isModuleAvailable(m));
  const published = authored.filter((m) => m.status === "published");
  const completed = available.filter((m) => pp?.modules[m.id]?.completedAt);
  return {
    availableModules: available.length,
    publishedModules: published.length,
    completedModules: completed.length,
    plannedModules: p.modules.length - authored.length,
    /** Only meaningful against the published version; draft-only pathways are never "complete". */
    pathwayComplete: published.length > 0 && published.every((m) => pp?.modules[m.id]?.completedAt),
  };
}

/**
 * Whether students can open a module. Draft modules are usable but never presented as complete
 * or reviewed (see README: publication); planned modules are not openable.
 */
export function isModuleAvailable(m: ModuleDef): boolean {
  return m.status === "published" || m.status === "draft" || m.status === "in-review";
}

/** The step to resume: the saved position if still valid, else the first incomplete step. */
export function resumeTarget(
  m: ModuleDef,
  mp: ModuleProgress | undefined,
  stage?: StageKey,
): { stage: StageKey; stepId: string } {
  const saved = mp?.position?.stepId;
  const savedStage = saved ? stageOfStep(m, saved) : undefined;
  const done = (id: string) => !!mp?.completedSteps[id];
  if (stage) {
    if (saved && savedStage === stage) return { stage, stepId: saved };
    const st = m.stages.find((s) => s.key === stage);
    const next = st?.steps.find((s) => s.required && !done(s.id)) ?? st?.steps[0];
    if (st && next) return { stage, stepId: next.id };
  }
  if (saved && savedStage) return { stage: savedStage, stepId: saved };
  for (const st of m.stages) {
    const next = st.steps.find((s) => s.required && !done(s.id));
    if (next) return { stage: st.key, stepId: next.id };
  }
  const first = m.stages[0]!;
  return { stage: first.key, stepId: first.steps[0]!.id };
}
