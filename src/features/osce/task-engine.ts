// Deterministic state machine for task stations (Data Interpretation, Clinical
// Reasoning & Management, Clinical Handover & Case Presentation).
//
// Lifecycle: door (reading) → task (timed sections) → viva (timed examiner
// questions) → debrief. Like the conversation engine it never reads the clock,
// storage or network: callers advance time explicitly and pass in validated AI
// results. Guided answers are scored from authored answer keys; Free-form
// answers are scored only from a server-validated evaluation with quoted
// evidence.
import {
  roundMarks,
  itemStatus,
  practiceBand,
  sumCriteria,
  vivaCriterion,
  vivaReasoning,
  type EvaluationCriterion,
  type EvaluationItem,
  type EvaluationSafetyFlag,
  type StationEvaluation,
} from "./evaluation.js";
import {
  scoreExaminerQuestion,
  type ExaminerAnswer,
  type ExaminerTextGrade,
  type VivaEndReason,
} from "./engine.js";
import { examinerQuestionMarks, type OsceMode } from "./schema.js";
import type { OsceTaskStation, TaskRubricItem } from "./task-schema.js";

export type TaskPhase = "door" | "task" | "viva" | "debrief";
export type TaskFormat = "guided" | "free_form";

export interface TaskGuidedAnswer {
  itemId: string;
  optionIds: string[];
  answeredAtSecond: number;
}

export interface TaskFreeTextAnswer {
  sectionId: string;
  text: string;
  savedAtSecond: number;
}

/** One validated AI award (quotes verified against the student's own text). */
export interface TaskAiItemAward {
  itemId: string;
  award: "full" | "partial" | "none";
  quote: string | null;
  uncertain: boolean;
  feedback: string;
}

export interface TaskAiEvaluation {
  evaluationId: string;
  items: TaskAiItemAward[];
  unsafeStatements: Array<{ quote: string; concern: string }>;
}

export interface TaskEvent {
  id: string;
  atSecond: number;
  type:
    | "door"
    | "task_started"
    | "section_opened"
    | "answer"
    | "text_saved"
    | "hint"
    | "task_ended"
    | "viva_answer"
    | "viva_ended"
    | "evaluated"
    | "result";
  title: string;
  detail: string;
}

export interface TaskState {
  version: 1;
  kind: "task";
  stationId: string;
  mode: OsceMode;
  format: TaskFormat;
  sessionSeed: number;
  phase: TaskPhase;
  status: "active" | "complete";
  readingSecondsRemaining: number;
  taskSecondsRemaining: number;
  /** Learn mode never forces the end of the task; time beyond zero is tracked. */
  overtimeSeconds: number;
  vivaSecondsRemaining: number;
  activeSectionId: string;
  visitedSectionIds: string[];
  guidedAnswers: Record<string, TaskGuidedAnswer>;
  freeText: Record<string, TaskFreeTextAnswer>;
  hintsUsed: Array<{ sectionId: string; atSecond: number; cost: number }>;
  endReason: "student" | "time" | null;
  vivaEndReason: VivaEndReason | null;
  examinerAnswers: ExaminerAnswer[];
  aiEvaluation: TaskAiEvaluation | null;
  /** True once a Free-form attempt has been sent for marking. */
  evaluationRequested: boolean;
  events: TaskEvent[];
  sequence: number;
}

export class TaskEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TaskEngineError";
  }
}

export const MAX_SECTION_TEXT = 2000;
/** Practice hints allowed per attempt (one per section, at most three). */
export const MAX_TASK_HINTS = 3;

function clone(state: TaskState): TaskState {
  return structuredClone(state);
}

function assertStation(state: TaskState, station: OsceTaskStation): void {
  if (state.stationId !== station.id) {
    throw new TaskEngineError("This attempt belongs to a different station.");
  }
}

function taskElapsed(state: TaskState, station: OsceTaskStation): number {
  return station.taskSeconds - state.taskSecondsRemaining + state.overtimeSeconds;
}

function stationElapsed(state: TaskState, station: OsceTaskStation): number {
  return state.phase === "viva" || state.phase === "debrief"
    ? taskElapsed(state, station) + (station.vivaSeconds - state.vivaSecondsRemaining)
    : taskElapsed(state, station);
}

function log(
  state: TaskState,
  station: OsceTaskStation,
  event: Omit<TaskEvent, "id" | "atSecond">,
): void {
  state.sequence += 1;
  state.events.push({
    ...event,
    id: `task_event_${state.sequence}`,
    atSecond: stationElapsed(state, station),
  });
}

export function createTaskState(
  station: OsceTaskStation,
  mode: OsceMode,
  format: TaskFormat,
  sessionSeed: number,
): TaskState {
  if (!Number.isInteger(sessionSeed)) throw new TaskEngineError("A whole-number seed is required.");
  const firstSection = station.sections[0];
  if (!firstSection) throw new TaskEngineError("This station has no task sections.");
  return {
    version: 1,
    kind: "task",
    stationId: station.id,
    mode,
    format,
    sessionSeed,
    phase: "door",
    status: "active",
    readingSecondsRemaining: station.readingSeconds,
    taskSecondsRemaining: station.taskSeconds,
    overtimeSeconds: 0,
    vivaSecondsRemaining: station.vivaSeconds,
    activeSectionId: firstSection.id,
    visitedSectionIds: [],
    guidedAnswers: {},
    freeText: {},
    hintsUsed: [],
    endReason: null,
    vivaEndReason: null,
    examinerAnswers: [],
    aiEvaluation: null,
    evaluationRequested: false,
    events: [
      {
        id: "task_event_1",
        atSecond: 0,
        type: "door",
        title: "Candidate reading time",
        detail: station.candidateInstructions,
      },
    ],
    sequence: 1,
  };
}

export function advanceTaskReading(
  state: TaskState,
  station: OsceTaskStation,
  seconds: number,
): TaskState {
  assertStation(state, station);
  if (state.phase !== "door") return state;
  const next = clone(state);
  next.readingSecondsRemaining = Math.max(0, next.readingSecondsRemaining - Math.max(0, seconds));
  return next;
}

export function skipTaskReading(state: TaskState, station: OsceTaskStation): TaskState {
  assertStation(state, station);
  if (state.phase !== "door") return state;
  const next = clone(state);
  next.readingSecondsRemaining = 0;
  return next;
}

export function startTask(state: TaskState, station: OsceTaskStation): TaskState {
  assertStation(state, station);
  if (state.phase !== "door") throw new TaskEngineError("The station has already started.");
  const next = clone(state);
  next.phase = "task";
  next.readingSecondsRemaining = 0;
  next.visitedSectionIds = [next.activeSectionId];
  log(next, station, {
    type: "task_started",
    title: "The bell rings",
    detail: station.openingLine,
  });
  return next;
}

function assertTaskActive(state: TaskState): void {
  if (state.phase !== "task" || state.status !== "active") {
    throw new TaskEngineError("This action is only available during the station task.");
  }
}

export function openTaskSection(
  state: TaskState,
  station: OsceTaskStation,
  sectionId: string,
): TaskState {
  assertStation(state, station);
  assertTaskActive(state);
  const section = station.sections.find((entry) => entry.id === sectionId);
  if (!section) throw new TaskEngineError(`Unknown section: ${sectionId}.`);
  if (state.activeSectionId === sectionId) return state;
  const next = clone(state);
  next.activeSectionId = sectionId;
  if (!next.visitedSectionIds.includes(sectionId)) {
    next.visitedSectionIds.push(sectionId);
    log(next, station, { type: "section_opened", title: section.label, detail: section.title });
  }
  return next;
}

export function answerTaskItem(
  state: TaskState,
  station: OsceTaskStation,
  itemId: string,
  optionIds: string[],
): TaskState {
  assertStation(state, station);
  assertTaskActive(state);
  if (state.format !== "guided") throw new TaskEngineError("Structured answers are Guided only.");
  const item = station.rubric.items.find((entry) => entry.id === itemId);
  if (!item) throw new TaskEngineError(`Unknown task item: ${itemId}.`);
  if (state.guidedAnswers[itemId]) throw new TaskEngineError("This decision is already recorded.");
  const unique = [...new Set(optionIds)];
  const valid = new Set(item.guided.options.map((option) => option.id));
  if (!unique.length) throw new TaskEngineError("Select at least one option.");
  if (unique.some((id) => !valid.has(id))) throw new TaskEngineError("Unknown option selected.");
  if (item.guided.type === "single" && unique.length !== 1) {
    throw new TaskEngineError("Choose exactly one option.");
  }
  const next = clone(state);
  next.guidedAnswers[itemId] = {
    itemId,
    optionIds: unique,
    answeredAtSecond: taskElapsed(next, station),
  };
  log(next, station, {
    type: "answer",
    title: item.guided.prompt,
    detail: item.guided.options
      .filter((option) => unique.includes(option.id))
      .map((option) => option.text)
      .join("; "),
  });
  return next;
}

export function saveSectionText(
  state: TaskState,
  station: OsceTaskStation,
  sectionId: string,
  text: string,
): TaskState {
  assertStation(state, station);
  assertTaskActive(state);
  if (state.format !== "free_form")
    throw new TaskEngineError("Written answers are Free-form only.");
  if (!station.sections.some((entry) => entry.id === sectionId)) {
    throw new TaskEngineError(`Unknown section: ${sectionId}.`);
  }
  const trimmed = text.slice(0, MAX_SECTION_TEXT);
  if ((state.freeText[sectionId]?.text ?? "") === trimmed) return state;
  const next = clone(state);
  next.freeText[sectionId] = {
    sectionId,
    text: trimmed,
    savedAtSecond: taskElapsed(next, station),
  };
  return next;
}

export function takeTaskHint(
  state: TaskState,
  station: OsceTaskStation,
  sectionId: string,
): TaskState {
  assertStation(state, station);
  assertTaskActive(state);
  if (state.mode !== "practice") throw new TaskEngineError("Hints are available in Practice only.");
  const section = station.sections.find((entry) => entry.id === sectionId);
  if (!section) throw new TaskEngineError(`Unknown section: ${sectionId}.`);
  if (state.hintsUsed.some((hint) => hint.sectionId === sectionId)) return state;
  if (state.hintsUsed.length >= MAX_TASK_HINTS) {
    throw new TaskEngineError("All hints for this attempt have been used.");
  }
  const next = clone(state);
  next.hintsUsed.push({ sectionId, atSecond: taskElapsed(next, station), cost: station.hintCost });
  log(next, station, { type: "hint", title: `Hint · ${section.label}`, detail: section.hint });
  return next;
}

function endTask(next: TaskState, station: OsceTaskStation, reason: "student" | "time"): void {
  next.phase = "viva";
  next.endReason = reason;
  log(next, station, {
    type: "task_ended",
    title: reason === "time" ? "Time called" : "Task finished",
    detail:
      reason === "time"
        ? "The bell ended the station task."
        : "The candidate finished the task and met the examiner.",
  });
}

/** Task clock. Learn mode records overtime instead of ending the task. */
export function advanceTaskTime(
  state: TaskState,
  station: OsceTaskStation,
  seconds: number,
): TaskState {
  assertStation(state, station);
  if (seconds <= 0 || state.status !== "active") return state;
  if (state.phase === "viva") return advanceTaskVivaTime(state, station, seconds);
  if (state.phase !== "task") return state;
  const next = clone(state);
  const remaining = next.taskSecondsRemaining - seconds;
  next.taskSecondsRemaining = Math.max(0, remaining);
  if (remaining < 0) {
    if (next.mode === "learn") next.overtimeSeconds += -remaining;
    else endTask(next, station, "time");
  } else if (remaining === 0 && next.mode !== "learn") {
    endTask(next, station, "time");
  }
  return next;
}

export function finishTask(state: TaskState, station: OsceTaskStation): TaskState {
  assertStation(state, station);
  assertTaskActive(state);
  const next = clone(state);
  endTask(next, station, "student");
  return next;
}

export function markEvaluationRequested(state: TaskState): TaskState {
  if (state.evaluationRequested) return state;
  const next = clone(state);
  next.evaluationRequested = true;
  return next;
}

function completeTaskStation(
  next: TaskState,
  station: OsceTaskStation,
  reason: VivaEndReason,
): void {
  for (const question of station.examinerQuestions) {
    if (next.examinerAnswers.some((answer) => answer.questionId === question.id)) continue;
    next.examinerAnswers.push({
      questionId: question.id,
      selectedOptionIds: [],
      scorePercent: 0,
      answeredAtSecond: stationElapsed(next, station),
      unanswered: true,
    });
  }
  next.vivaEndReason = reason;
  if (reason !== "answered") {
    log(next, station, {
      type: "viva_ended",
      title: reason === "time" ? "Viva time called" : "Viva finished early",
      detail: "Unanswered examiner questions score zero.",
    });
  }
  next.phase = "debrief";
  next.status = "complete";
  log(next, station, { type: "result", title: "Station complete", detail: "Marks calculated." });
}

function assertViva(state: TaskState): void {
  if (state.phase !== "viva" || state.status !== "active") {
    throw new TaskEngineError("The examiner viva is not active.");
  }
}

export function advanceTaskVivaTime(
  state: TaskState,
  station: OsceTaskStation,
  seconds: number,
): TaskState {
  assertStation(state, station);
  if (state.phase !== "viva" || state.status !== "active" || seconds <= 0) return state;
  if (state.mode === "learn") return state;
  const next = clone(state);
  next.vivaSecondsRemaining = Math.max(0, next.vivaSecondsRemaining - seconds);
  if (next.vivaSecondsRemaining === 0) completeTaskStation(next, station, "time");
  return next;
}

function openVivaQuestion(state: TaskState, station: OsceTaskStation, questionId: string) {
  assertViva(state);
  if (state.examinerAnswers.some((answer) => answer.questionId === questionId)) {
    throw new TaskEngineError("This examiner question has already been answered.");
  }
  const question = station.examinerQuestions.find((entry) => entry.id === questionId);
  if (!question) throw new TaskEngineError(`Unknown examiner question: ${questionId}.`);
  return question;
}

function pushVivaAnswer(
  state: TaskState,
  station: OsceTaskStation,
  answer: Omit<ExaminerAnswer, "answeredAtSecond">,
  title: string,
): TaskState {
  const next = clone(state);
  next.examinerAnswers.push({ ...answer, answeredAtSecond: stationElapsed(next, station) });
  log(next, station, { type: "viva_answer", title, detail: `${answer.scorePercent}%` });
  if (next.examinerAnswers.length === station.examinerQuestions.length) {
    completeTaskStation(next, station, "answered");
  }
  return next;
}

export function answerTaskViva(
  state: TaskState,
  station: OsceTaskStation,
  questionId: string,
  optionIds: string[],
): TaskState {
  assertStation(state, station);
  const question = openVivaQuestion(state, station, questionId);
  const unique = [...new Set(optionIds)];
  const valid = new Set(question.options.map((option) => option.id));
  if (!unique.length || unique.some((id) => !valid.has(id))) {
    throw new TaskEngineError("Select a valid answer.");
  }
  if (question.type === "single" && unique.length !== 1) {
    throw new TaskEngineError("This examiner question accepts one answer.");
  }
  return pushVivaAnswer(
    state,
    station,
    {
      questionId,
      selectedOptionIds: unique,
      scorePercent: scoreExaminerQuestion(question, unique),
    },
    question.prompt,
  );
}

export function answerTaskVivaText(
  state: TaskState,
  station: OsceTaskStation,
  grade: ExaminerTextGrade,
): TaskState {
  assertStation(state, station);
  const question = openVivaQuestion(state, station, grade.questionId);
  const marks = examinerQuestionMarks(question);
  return pushVivaAnswer(
    state,
    station,
    {
      questionId: question.id,
      selectedOptionIds: [],
      scorePercent: Math.round(Math.min(1, Math.max(0, grade.marksAwarded / marks)) * 100),
      responseText: grade.responseText,
      followUpPrompt: grade.followUpPrompt,
      followUpText: grade.followUpText,
      awardedPointIds: grade.awardedPointIds,
      evidence: grade.evidence,
      feedback: grade.feedback,
      uncertain: grade.uncertain,
    },
    question.prompt,
  );
}

export function finishTaskViva(state: TaskState, station: OsceTaskStation): TaskState {
  assertStation(state, station);
  assertViva(state);
  const next = clone(state);
  completeTaskStation(next, station, "student");
  return next;
}

/** Attach a server-validated Free-form evaluation (any phase after the task). */
export function applyTaskAiEvaluation(
  state: TaskState,
  station: OsceTaskStation,
  evaluation: TaskAiEvaluation,
): TaskState {
  assertStation(state, station);
  const itemIds = new Set(station.rubric.items.map((item) => item.id));
  const unknown = evaluation.items.find((entry) => !itemIds.has(entry.itemId));
  if (unknown) throw new TaskEngineError(`Unknown rubric item: ${unknown.itemId}.`);
  const next = clone(state);
  next.aiEvaluation = structuredClone(evaluation);
  next.evaluationRequested = true;
  log(next, station, {
    type: "evaluated",
    title: "Written answers marked",
    detail: `${evaluation.items.filter((item) => item.award !== "none").length} rubric points evidenced.`,
  });
  return next;
}

/** Deterministic score fraction for one Guided decision. */
export function guidedItemFraction(item: TaskRubricItem, optionIds: readonly string[]): number {
  const selected = new Set(optionIds);
  const correct = item.guided.options.filter((option) => option.correct);
  if (item.guided.type === "single") {
    return correct.some((option) => selected.has(option.id)) ? 1 : 0;
  }
  const hits = correct.filter((option) => selected.has(option.id)).length;
  const misses = item.guided.options.filter(
    (option) => !option.correct && selected.has(option.id),
  ).length;
  return Math.min(1, Math.max(0, (hits - misses) / Math.max(1, correct.length)));
}

/** Rubric-based marksheet for a completed (or in-progress) task attempt. */
export function evaluateTaskAttempt(state: TaskState, station: OsceTaskStation): StationEvaluation {
  assertStation(state, station);
  const safetyFlags: EvaluationSafetyFlag[] = [];
  const aiById = new Map((state.aiEvaluation?.items ?? []).map((entry) => [entry.itemId, entry]));
  const awaitingAi = state.format === "free_form" && !state.aiEvaluation;

  const criteria: EvaluationCriterion[] = station.rubric.criteria.map((criterion) => {
    const items = station.rubric.items
      .filter((item) => item.criterionId === criterion.id)
      .map((item): EvaluationItem => {
        if (state.format === "guided") {
          const answer = state.guidedAnswers[item.id];
          const fraction = answer ? guidedItemFraction(item, answer.optionIds) : 0;
          const awarded = roundMarks(fraction * item.marks);
          for (const option of item.guided.options) {
            if (option.unsafe && answer?.optionIds.includes(option.id)) {
              safetyFlags.push({
                id: `${item.id}:${option.id}`,
                label: option.unsafe,
                kind: "unsafe_action",
              });
            }
          }
          const chosen = answer
            ? item.guided.options
                .filter((option) => answer.optionIds.includes(option.id))
                .map((option) => option.text)
                .join("; ")
            : null;
          return {
            id: item.id,
            label: item.label,
            marksAwarded: awarded,
            marksAvailable: item.marks,
            status: itemStatus(awarded, item.marks),
            evidence: chosen,
            source: answer ? "guided" : "none",
            uncertain: false,
            safetyCritical: item.safetyCritical,
            feedback: fraction >= 1 ? null : item.guided.explanation,
          };
        }
        const ai = aiById.get(item.id);
        const awarded =
          ai?.award === "full"
            ? item.marks
            : ai?.award === "partial"
              ? roundMarks(item.marks / 2)
              : 0;
        return {
          id: item.id,
          label: item.label,
          marksAwarded: awarded,
          marksAvailable: item.marks,
          status: itemStatus(awarded, item.marks),
          evidence: ai?.quote ?? null,
          source: ai && ai.award !== "none" ? "free_form" : "none",
          uncertain: awaitingAi || Boolean(ai?.uncertain),
          safetyCritical: item.safetyCritical,
          feedback: awaitingAi
            ? "Written answers have not been marked yet."
            : awarded >= item.marks
              ? (ai?.feedback ?? null)
              : (ai?.feedback ?? item.guided.explanation),
        };
      });
    return {
      id: criterion.id,
      label: criterion.label,
      kind: "task",
      marksAwarded: roundMarks(items.reduce((sum, item) => sum + item.marksAwarded, 0)),
      marksAvailable: roundMarks(items.reduce((sum, item) => sum + item.marksAvailable, 0)),
      items,
    };
  });

  const taskItems = criteria.flatMap((criterion) => criterion.items);
  if (!awaitingAi) {
    for (const item of taskItems) {
      if (item.safetyCritical && item.status === "missed") {
        safetyFlags.push({
          id: `omitted:${item.id}`,
          label: item.label,
          kind: "critical_omission",
        });
      }
    }
  }
  for (const [index, statement] of (state.aiEvaluation?.unsafeStatements ?? []).entries()) {
    safetyFlags.push({
      id: `statement:${index}`,
      label: statement.concern,
      kind: "review",
      detail: statement.quote,
    });
  }

  criteria.push(vivaCriterion(station.examinerQuestions, state.examinerAnswers));
  const hintCost = state.hintsUsed.reduce((sum, hint) => sum + hint.cost, 0);
  if (hintCost > 0) {
    criteria.push({
      id: "practice_hints",
      label: "Practice hints",
      kind: "deduction",
      marksAwarded: -hintCost,
      marksAvailable: 0,
      items: state.hintsUsed.map((hint, index) => ({
        id: `hint_${index + 1}`,
        label: `Hint used · ${station.sections.find((s) => s.id === hint.sectionId)?.label ?? hint.sectionId}`,
        marksAwarded: -hint.cost,
        marksAvailable: 0,
        status: "penalised",
        evidence: null,
        source: "guided",
        uncertain: false,
        safetyCritical: false,
        feedback: null,
      })),
    });
  }

  const totals = sumCriteria(criteria);
  const percent = totals.available ? Math.round((totals.awarded / totals.available) * 100) : 0;
  const itemsById = new Map(station.rubric.items.map((item) => [item.id, item]));
  const missed = taskItems
    .filter((item) => item.status !== "awarded")
    .sort(
      (left, right) =>
        Number(right.safetyCritical) - Number(left.safetyCritical) ||
        right.marksAvailable - left.marksAvailable,
    );

  return {
    version: 1,
    stationId: station.id,
    stationType: station.type,
    title: station.title,
    mode: state.mode,
    format: state.format,
    formatsUsed: [state.format],
    assisted: state.format === "guided" || state.hintsUsed.length > 0,
    marksAwarded: totals.awarded,
    marksAvailable: totals.available,
    percent,
    practiceBand: practiceBand(percent),
    rating: null,
    criteria,
    strengths: taskItems
      .filter((item) => item.status === "awarded")
      .sort((left, right) => right.marksAvailable - left.marksAvailable)
      .map((item) => item.label)
      .slice(0, 4),
    missed: missed.map((item) => item.label).slice(0, 6),
    suggestions: missed
      .map((item) => itemsById.get(item.id)?.guided.explanation ?? "")
      .filter(Boolean)
      .slice(0, 3),
    reasoning: vivaReasoning(station.examinerQuestions, state.examinerAnswers),
    safetyFlags,
    uncertainCount:
      taskItems.filter((item) => item.uncertain).length +
      state.examinerAnswers.filter((answer) => answer.uncertain).length,
    viva: {
      answered: state.examinerAnswers.filter((answer) => !answer.unanswered).length,
      total: station.examinerQuestions.length,
      endReason: state.vivaEndReason,
    },
  };
}

/** Sections that have at least one recorded answer (for the progress checklist). */
export function touchedTaskSections(state: TaskState, station: OsceTaskStation): Set<string> {
  const touched = new Set<string>();
  for (const section of station.sections) {
    const hasText = Boolean(state.freeText[section.id]?.text.trim());
    const hasChoice = station.rubric.items.some(
      (item) => item.sectionId === section.id && state.guidedAnswers[item.id],
    );
    if (hasText || hasChoice) touched.add(section.id);
  }
  return touched;
}
