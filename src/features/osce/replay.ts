// Deterministic replay of completed attempts, used by the server to verify
// marks instead of trusting client-computed results. Guided choices are
// re-applied through the same pure engines; AI-assessed answers are only
// accepted from server-stored, validated results.
import {
  advanceVivaTime,
  answerExaminerQuestion,
  createInitialOsceState,
  endConsultation,
  enterRoom,
  finishViva,
  requestNudge,
  selectOsceCard,
  synchronizeElapsedSecond,
  type ExaminerTextGrade,
  type OsceState,
} from "./engine.js";
import { OSCE_MODES, type OsceStation } from "./schema.js";
import {
  answerTaskItem,
  answerTaskViva,
  answerTaskVivaText,
  applyTaskAiEvaluation,
  createTaskState,
  finishTask,
  finishTaskViva,
  saveSectionText,
  startTask,
  takeTaskHint,
  type TaskAiEvaluation,
  type TaskState,
} from "./task-engine.js";
import type { OsceTaskStation } from "./task-schema.js";

export class ReplayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReplayError";
  }
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") throw new ReplayError("The attempt could not be read.");
  return structuredClone(value) as Record<string, unknown>;
}

/** Re-run a Guided conversation attempt (cards, nudges, MCQ viva) from scratch. */
export function replayConversationAttempt(submitted: unknown, station: OsceStation): OsceState {
  const imported = asObject(submitted) as unknown as OsceState;
  if (
    imported.version !== 2 ||
    imported.stationId !== station.id ||
    !OSCE_MODES.includes(imported.mode) ||
    !Number.isInteger(imported.sessionSeed) ||
    !Array.isArray(imported.interactions) ||
    !Array.isArray(imported.examinerAnswers)
  ) {
    throw new ReplayError("The attempt does not match this station.");
  }
  let state = enterRoom(
    createInitialOsceState(station, imported.mode, imported.sessionSeed, "guided"),
    station,
  );
  for (const interaction of imported.interactions) {
    if (state.phase !== "room") break;
    if (interaction.source === "free_form" || interaction.source === "voice") {
      throw new ReplayError("AI-assessed turns must be recorded through their AI session.");
    }
    if (interaction.source === "nudge") {
      state = synchronizeElapsedSecond(state, station, interaction.elapsedSecond);
      if (state.phase === "room") state = requestNudge(state, station);
      continue;
    }
    const card = station.cards.find((entry) => entry.id === interaction.cardId);
    if (!card) throw new ReplayError("The attempt contains an unknown action.");
    state = synchronizeElapsedSecond(
      state,
      station,
      Math.max(0, interaction.elapsedSecond - card.timeCostSec),
    );
    if (state.phase === "room") state = selectOsceCard(state, station, card.id);
  }
  if (state.phase === "room") {
    state =
      imported.endReason === "time"
        ? synchronizeElapsedSecond(state, station, station.clockSeconds)
        : endConsultation(state, station);
  }
  for (const answer of imported.examinerAnswers) {
    if (state.phase !== "examiner_questions") break;
    if (answer.unanswered) continue;
    if (answer.responseText) {
      throw new ReplayError("Free-text viva answers must be recorded through their AI session.");
    }
    state = answerExaminerQuestion(state, station, answer.questionId, answer.selectedOptionIds);
  }
  if (state.phase === "examiner_questions") {
    if (imported.vivaEndReason === "time" && imported.mode !== "learn") {
      state = advanceVivaTime(state, station, state.vivaSecondsRemaining ?? station.vivaSeconds);
    }
    if (state.phase === "examiner_questions") state = finishViva(state, station);
  }
  return state;
}

/** Re-run a task attempt; Free-form marks come only from stored AI results. */
export function replayTaskAttempt(
  submitted: unknown,
  station: OsceTaskStation,
  ai: { evaluation: TaskAiEvaluation | null; vivaGrades: Map<string, ExaminerTextGrade> },
): TaskState {
  const imported = asObject(submitted) as unknown as TaskState;
  if (
    imported.kind !== "task" ||
    imported.stationId !== station.id ||
    !OSCE_MODES.includes(imported.mode) ||
    (imported.format !== "guided" && imported.format !== "free_form") ||
    !Number.isInteger(imported.sessionSeed)
  ) {
    throw new ReplayError("The attempt does not match this station.");
  }
  let state = startTask(
    createTaskState(station, imported.mode, imported.format, imported.sessionSeed),
    station,
  );
  if (imported.mode === "practice") {
    for (const hint of imported.hintsUsed ?? [])
      state = takeTaskHint(state, station, hint.sectionId);
  }
  if (imported.format === "guided") {
    const answers = Object.values(imported.guidedAnswers ?? {}).sort(
      (left, right) => left.answeredAtSecond - right.answeredAtSecond,
    );
    for (const answer of answers)
      state = answerTaskItem(state, station, answer.itemId, answer.optionIds);
  } else {
    for (const answer of Object.values(imported.freeText ?? {})) {
      state = saveSectionText(state, station, answer.sectionId, answer.text);
    }
  }
  state = finishTask(state, station);
  if (imported.format === "free_form" && ai.evaluation) {
    state = applyTaskAiEvaluation(state, station, ai.evaluation);
  }
  for (const answer of imported.examinerAnswers ?? []) {
    if (state.phase !== "viva") break;
    if (answer.unanswered) continue;
    if (answer.responseText) {
      const grade = ai.vivaGrades.get(answer.questionId);
      if (grade) state = answerTaskVivaText(state, station, grade);
      continue;
    }
    state = answerTaskViva(state, station, answer.questionId, answer.selectedOptionIds);
  }
  if (state.phase === "viva") {
    state = finishTaskViva(state, station);
    if (imported.vivaEndReason === "time") state = { ...state, vivaEndReason: "time" };
  }
  return state;
}
