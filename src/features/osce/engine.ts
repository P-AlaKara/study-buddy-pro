import {
  POOR_TECHNIQUE_STYLES,
  examinerQuestionMarks,
  type ExaminerQuestion,
  type OsceCard,
  type OsceCategory,
  type OsceInputKind,
  type OsceInteractionFormat,
  type OsceInteractionRating,
  type OsceMode,
  type OsceStation,
  type PatientExpression,
  type RapportBand,
} from "./schema.js";
import {
  resolveExaminerReaction,
  type ExaminerReactionCause,
  type ExaminerReactionExpression,
} from "./reaction-config.js";

export type OscePhase = "door" | "room" | "examiner_questions" | "debrief";
export type OsceStatus = "active" | "complete";
export type EndReason = "student" | "time" | null;
export type GlobalRating = "clear_fail" | "borderline" | "pass" | "good" | "excellent";
export type ClockWarning = "two_minutes" | "thirty_seconds" | "final_bell";
export type CurveballStatus = "dormant" | "pending" | "responded";
export type CueStatus = "active" | "picked" | "missed";
export type ChecklistDomain = string;
export type VivaEndReason = "answered" | "student" | "time";

export type OsceTimelineEventType =
  | "door"
  | "room_entered"
  | "action"
  | "cue"
  | "cue_picked"
  | "cue_missed"
  | "curveball"
  | "critical_fail"
  | "clock_warning"
  | "nudge"
  | "consultation_ended"
  | "examiner_answer"
  | "viva_ended"
  | "voice_evaluated"
  | "result";

export interface OsceTimelineEvent {
  id: string;
  elapsedSecond: number;
  type: OsceTimelineEventType;
  title: string;
  detail: string;
  cardId?: string;
  cueId?: string;
  checklistItemIds?: string[];
}

export interface CompletedOsceAction {
  actionNumber: number;
  cardId: string;
  category: OsceCategory;
  startedAtSecond: number;
  completedAtSecond: number;
  timeCostSec: number;
  replyBand: RapportBand;
  reply: string;
  revealedFactIds: string[];
  satisfiedChecklistItemIds: string[];
  penalisedChecklistItemIds: string[];
  rapportBefore: number;
  rapportAfter: number;
  examinerSignal: OsceCard["examinerReaction"];
  wasPoorTechnique: boolean;
}

export interface GuidedConsultationInteraction {
  id: string;
  source: "guided";
  actionNumber: number;
  inputKind: "question" | "statement" | "clinical_action";
  studentText: string;
  patientResponse: string;
  cardId: string;
  elapsedSecond: number;
}

export interface FreeFormConsultationInteraction {
  id: string;
  source: "free_form";
  actionNumber: number;
  inputKind: OsceInputKind;
  studentText: string;
  patientResponse: string;
  interactionRating: OsceInteractionRating;
  avatarExpression: PatientExpression;
  matchedCardIds: string[];
  revealedFactIds: string[];
  satisfiedChecklistItemIds: string[];
  penalisedChecklistItemIds: string[];
  cuePickupIds: string[];
  timeCostSec: number;
  elapsedSecond: number;
}

export interface NudgeConsultationInteraction {
  id: string;
  source: "nudge";
  actionNumber: number;
  text: string;
  elapsedSecond: number;
}

/** One spoken exchange from a live-voice consultation (rated after the task). */
export interface VoiceConsultationInteraction {
  id: string;
  source: "voice";
  actionNumber: number;
  turn: number;
  studentText: string;
  patientResponse: string;
  interactionRating: OsceInteractionRating;
  elapsedSecond: number;
}

export type OsceConsultationInteraction =
  | GuidedConsultationInteraction
  | FreeFormConsultationInteraction
  | NudgeConsultationInteraction
  | VoiceConsultationInteraction;

/** A transcript line from a live-voice consultation. */
export interface VoiceTranscriptTurn {
  turn: number;
  speaker: "student" | "patient";
  text: string;
  atSecond: number;
}

/**
 * Validated, ID-checked evaluation of a voice transcript. The server builds it
 * from model output after verifying every evidence quote against the
 * transcript; the engine applies it deterministically.
 */
export interface VoiceConsultationEvaluation {
  evaluationId: string;
  transcript: VoiceTranscriptTurn[];
  elapsedSeconds: number;
  awards: Array<{ itemId: string; turn: number; quote: string; uncertain: boolean }>;
  penalties: Array<{ itemId: string; turn: number; quote: string }>;
  turnRatings: Array<{ turn: number; rating: OsceInteractionRating }>;
  factsDisclosed: string[];
  matchedCardIds: string[];
  cues: Array<{ cueId: string; raisedAtTurn: number; pickedUpAtTurn: number | null }>;
  curveball: { askedAtTurn: number | null; responseCardId: string | null };
  unverified: Array<{ itemId: string; reason: string }>;
  endConsultation: boolean;
}

export interface FreeFormInteractionEffect {
  interactionId: string;
  studentInput: string;
  patientResponse: string;
  inputKind: OsceInputKind;
  interactionRating: OsceInteractionRating;
  avatarExpression: PatientExpression;
  matchedCardIds: string[];
  factsDisclosed: string[];
  objectivesSatisfied: string[];
  objectivesPenalised: string[];
  cuePickups: string[];
  curveballResponseCardId: string | null;
}

export interface ExaminerReactionLog {
  id: string;
  actionId: string;
  actionNumber: number;
  cardId: string;
  expression: ExaminerReactionExpression;
  cause: ExaminerReactionCause;
  causeLabel: string;
  isNoise: boolean;
  delayMs: number;
  triggeredAtSecond: number;
  coachLine: string | null;
}

export interface CueRuntimeState {
  cueId: string;
  status: CueStatus;
  triggeredAtAction: number;
  triggeredAtSecond: number;
  actionsRemaining: number;
  resolvedAtAction: number | null;
  resolvedAtSecond: number | null;
}

export interface ChecklistAchievement {
  checklistItemId: string;
  cardId: string;
  actionNumber: number;
  elapsedSecond: number;
}

export interface ChecklistPenalty {
  checklistItemId: string;
  cardId: string;
  actionNumber: number;
  elapsedSecond: number;
}

export interface RapportPoint {
  elapsedSecond: number;
  actionNumber: number;
  value: number;
  delta: number;
  reason: string;
  cardId: string | null;
}

export interface NudgeUse {
  tier: 1 | 2 | 3;
  pointCost: number;
  text: string;
  elapsedSecond: number;
  /** The card a contextual hint suggested (so later hints don't repeat it). */
  cardId?: string;
}

export interface NudgeOptions {
  /** Station second to record (live voice keeps its own clock). */
  atSecond?: number;
  cardId?: string | null;
}

export interface ExaminerAnswer {
  questionId: string;
  selectedOptionIds: string[];
  scorePercent: number;
  answeredAtSecond: number;
  /** Free-text viva answers (AI formats). */
  responseText?: string;
  followUpPrompt?: string | null;
  followUpText?: string | null;
  awardedPointIds?: string[];
  evidence?: Array<{ pointId: string; quote: string }>;
  feedback?: string;
  uncertain?: boolean;
  /** Unanswered when the viva clock ran out or the student finished early. */
  unanswered?: boolean;
}

export interface ScoreBreakdown {
  checklist: number;
  communication: number;
  rapport: number;
  timeManagement: number;
  examinerQuestions: number;
  nudgePenalty: number;
  composite: number;
  checklistEarnedWeight: number;
  checklistTotalWeight: number;
  wastedSeconds: number;
  domainScores: Record<ChecklistDomain, number>;
}

export interface OsceResult {
  rating: GlobalRating;
  uncappedRating: GlobalRating;
  ratingReason: string;
  criticalFailIds: string[];
  score: ScoreBreakdown;
}

export interface OsceState {
  version: 2;
  stationId: string;
  mode: OsceMode;
  sessionSeed: number;
  phase: OscePhase;
  status: OsceStatus;
  endReason: EndReason;
  readingSecondsRemaining: number;
  remainingSeconds: number;
  idleRealSeconds: number;
  rapport: number;
  patientExpression: PatientExpression;
  latestPatientLine: string;
  completedActions: CompletedOsceAction[];
  interactions: OsceConsultationInteraction[];
  examinerReactions: ExaminerReactionLog[];
  revealedFactIds: string[];
  checklistAchievements: Record<string, ChecklistAchievement>;
  checklistPenalties: ChecklistPenalty[];
  cueStates: CueRuntimeState[];
  curveball: {
    status: CurveballStatus;
    triggeredAtSecond: number | null;
    triggeredBy: "card" | "clock" | null;
    responseCardId: string | null;
  };
  criticalFailIds: string[];
  warningsShown: ClockWarning[];
  nudgesUsed: NudgeUse[];
  examinerAnswers: ExaminerAnswer[];
  rapportHistory: RapportPoint[];
  cardOrder: Record<OsceCategory, string[]>;
  timeline: OsceTimelineEvent[];
  finalResult: OsceResult | null;
  sequence: number;
  /** How the attempt is conducted (absent on legacy states: treated as guided). */
  format?: OsceInteractionFormat;
  /** Viva clock (absent on legacy states: initialised on entering the viva). */
  vivaSecondsRemaining?: number;
  vivaEndReason?: VivaEndReason | null;
  /** Verified AI evidence per checklist item (voice and free-form). */
  aiEvidence?: Record<string, { quote: string; uncertain: boolean }>;
  /** Authored cards a voice evaluation matched (coverage only). */
  voiceMatchedCardIds?: string[];
  /** Possible evidence the evaluator offered but that could not be verified. */
  unverifiedEvidence?: Array<{ itemId: string; reason: string }>;
}

export class OsceEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OsceEngineError";
  }
}

const poorStyles = new Set<string>(POOR_TECHNIQUE_STYLES);
const SENSITIVE_RAPPORT_THRESHOLD = 55;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function cloneState(state: OsceState): OsceState {
  return structuredClone(state);
}

function hashText(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(values: readonly T[], seed: number): T[] {
  const result = [...values];
  const random = seededRandom(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

function createCardOrder(
  station: OsceStation,
  mode: OsceMode,
  sessionSeed: number,
): Record<OsceCategory, string[]> {
  return Object.fromEntries(
    station.categories.map(({ id: category }) => {
      const ids = station.cards.filter((card) => card.category === category).map((card) => card.id);
      return [
        category,
        mode === "learn" ? ids : shuffle(ids, sessionSeed ^ hashText(`${station.id}:${category}`)),
      ];
    }),
  ) as Record<OsceCategory, string[]>;
}

function assertState(state: OsceState, station: OsceStation): void {
  if (state.stationId !== station.id) {
    throw new OsceEngineError("This session belongs to a different OSCE station.");
  }
}

function assertRoomActive(state: OsceState): void {
  if (state.status !== "active" || state.phase !== "room") {
    throw new OsceEngineError("This action is only available while the consultation is active.");
  }
}

function elapsedSecond(state: OsceState, station: OsceStation): number {
  return station.clockSeconds - state.remainingSeconds;
}

function appendTimeline(state: OsceState, event: Omit<OsceTimelineEvent, "id">): void {
  state.sequence += 1;
  state.timeline.push({ ...event, id: `osce_event_${state.sequence}` });
}

export function completedCardIds(state: OsceState): Set<string> {
  return new Set([
    ...state.completedActions.map((action) => action.cardId),
    ...state.interactions.flatMap((interaction) =>
      interaction.source === "free_form" ? interaction.matchedCardIds : [],
    ),
    ...(state.voiceMatchedCardIds ?? []),
  ]);
}

function studentInteractionCount(state: OsceState): number {
  return state.interactions.filter((interaction) => interaction.source !== "nudge").length;
}

function rapportBandRank(band: RapportBand): number {
  return band === "low" ? 0 : band === "mid" ? 1 : 2;
}

function meetsRapportBand(current: RapportBand, minimum: RapportBand): boolean {
  return rapportBandRank(current) >= rapportBandRank(minimum);
}

export function getRapportBand(rapport: number): RapportBand {
  if (rapport < 35) return "low";
  if (rapport <= 65) return "mid";
  return "high";
}

export function formatOsceClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function createInitialOsceState(
  station: OsceStation,
  mode: OsceMode,
  sessionSeed: number,
  format: OsceInteractionFormat = "guided",
): OsceState {
  if (!Number.isInteger(sessionSeed)) {
    throw new OsceEngineError("A whole-number session seed is required.");
  }

  return {
    version: 2,
    stationId: station.id,
    mode,
    sessionSeed,
    phase: "door",
    status: "active",
    endReason: null,
    readingSecondsRemaining: station.readingSeconds,
    remainingSeconds: station.clockSeconds,
    idleRealSeconds: 0,
    rapport: 50,
    patientExpression: station.patient.initialExpression,
    latestPatientLine: "",
    completedActions: [],
    interactions: [],
    examinerReactions: [],
    revealedFactIds: [],
    checklistAchievements: {},
    checklistPenalties: [],
    cueStates: [],
    curveball: {
      status: "dormant",
      triggeredAtSecond: null,
      triggeredBy: null,
      responseCardId: null,
    },
    criticalFailIds: [],
    warningsShown: [],
    nudgesUsed: [],
    examinerAnswers: [],
    rapportHistory: [
      {
        elapsedSecond: 0,
        actionNumber: 0,
        value: 50,
        delta: 0,
        reason: "Starting rapport",
        cardId: null,
      },
    ],
    cardOrder: createCardOrder(station, mode, sessionSeed),
    timeline: [
      {
        id: "osce_event_1",
        elapsedSecond: 0,
        type: "door",
        title: "Candidate reading time",
        detail: station.candidateInstructions,
      },
    ],
    finalResult: null,
    sequence: 1,
    format,
    vivaSecondsRemaining: station.vivaSeconds,
    vivaEndReason: null,
    aiEvidence: {},
  };
}

export function advanceReadingCountdown(
  state: OsceState,
  station: OsceStation,
  realSeconds: number,
): OsceState {
  assertState(state, station);
  if (state.phase !== "door") throw new OsceEngineError("Reading time has already ended.");
  if (realSeconds < 0) throw new OsceEngineError("Reading time cannot move backwards.");
  const next = cloneState(state);
  next.readingSecondsRemaining = Math.max(0, next.readingSecondsRemaining - realSeconds);
  return next;
}

export function skipReading(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  if (state.phase !== "door") throw new OsceEngineError("Reading time has already ended.");
  const next = cloneState(state);
  next.readingSecondsRemaining = 0;
  return next;
}

export function enterRoom(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  if (state.phase !== "door") throw new OsceEngineError("The consultation room is already open.");
  const next = cloneState(state);
  next.phase = "room";
  next.readingSecondsRemaining = 0;
  next.latestPatientLine = station.patient.openingLine;
  appendTimeline(next, {
    elapsedSecond: 0,
    type: "room_entered",
    title: "The bell rings",
    detail: station.patient.openingLine,
  });
  return next;
}

function cueUnlockSatisfied(state: OsceState, id: string): boolean {
  const cue = state.cueStates.find((entry) => entry.cueId === id);
  return cue?.status === "active" || cue?.status === "picked";
}

function isCardAvailable(state: OsceState, station: OsceStation, card: OsceCard): boolean {
  const completed = completedCardIds(state);
  if (!card.repeatable && completed.has(card.id)) return false;
  if (station.curveball.responseCardIds.includes(card.id)) return false;

  if (card.availableOnlyInWindowOfCue) {
    const cue = state.cueStates.find(
      (entry) =>
        entry.cueId === card.availableOnlyInWindowOfCue &&
        entry.status === "active" &&
        entry.actionsRemaining > 0,
    );
    if (!cue) return false;
  }

  return card.unlockedBy.every((id) => completed.has(id) || cueUnlockSatisfied(state, id));
}

export function getAvailableCards(
  state: OsceState,
  station: OsceStation,
  category?: OsceCategory,
): OsceCard[] {
  assertState(state, station);
  if (state.phase !== "room" || state.status !== "active") return [];

  if (state.curveball.status === "pending") {
    const responses = station.curveball.responseCardIds
      .map((id) => station.cards.find((card) => card.id === id))
      .filter((card): card is OsceCard => Boolean(card));
    return category ? responses.filter((card) => card.category === category) : responses;
  }

  const candidates = station.cards.filter(
    (card) => (!category || card.category === category) && isCardAvailable(state, station, card),
  );
  const categoryOrder = station.categories.map((entry) => entry.id);
  return candidates.sort((first, second) => {
    if (first.category !== second.category) {
      return categoryOrder.indexOf(first.category) - categoryOrder.indexOf(second.category);
    }
    const order = state.cardOrder[first.category] ?? [];
    return order.indexOf(first.id) - order.indexOf(second.id);
  });
}

function addCriticalFail(state: OsceState, station: OsceStation, failureId: string): void {
  if (state.criticalFailIds.includes(failureId)) return;
  const failure = station.criticalFails.find((entry) => entry.id === failureId);
  if (!failure) return;
  state.criticalFailIds.push(failureId);
  appendTimeline(state, {
    elapsedSecond: elapsedSecond(state, station),
    type: "critical_fail",
    title: "Critical fail recorded",
    detail: failure.label,
  });
}

function activateCurveball(
  state: OsceState,
  station: OsceStation,
  triggeredBy: "card" | "clock",
): void {
  if (state.curveball.status !== "dormant") return;
  state.curveball = {
    status: "pending",
    triggeredAtSecond: elapsedSecond(state, station),
    triggeredBy,
    responseCardId: null,
  };
  state.latestPatientLine = station.curveball.patientLine;
  state.patientExpression = "worried";
  appendTimeline(state, {
    elapsedSecond: elapsedSecond(state, station),
    type: "curveball",
    title: "The patient asks a direct question",
    detail: station.curveball.patientLine,
  });
}

function evaluateMissingCriticalFails(state: OsceState, station: OsceStation): void {
  const achieved = new Set(Object.keys(state.checklistAchievements));
  for (const failure of station.criticalFails) {
    if (failure.trigger === "action") continue;
    const missing = failure.triggeredBy.filter((id) => !achieved.has(id));
    const triggered =
      failure.trigger === "missing_any_checklist"
        ? missing.length > 0
        : missing.length === failure.triggeredBy.length;
    if (triggered) addCriticalFail(state, station, failure.id);
  }
}

function endRoom(state: OsceState, station: OsceStation, reason: Exclude<EndReason, null>): void {
  if (state.phase !== "room") return;
  state.phase = "examiner_questions";
  state.endReason = reason;
  state.idleRealSeconds = 0;
  state.vivaSecondsRemaining = state.vivaSecondsRemaining ?? station.vivaSeconds;
  evaluateMissingCriticalFails(state, station);
  appendTimeline(state, {
    elapsedSecond: elapsedSecond(state, station),
    type: "consultation_ended",
    title: reason === "time" ? "Time called" : "Consultation ended",
    detail:
      reason === "time"
        ? "The final bell ended the consultation."
        : "The student chose to end the consultation.",
  });
}

function processClockTransitions(
  state: OsceState,
  station: OsceStation,
  previousRemaining: number,
): void {
  const thresholds: Array<{ seconds: number; warning: ClockWarning; detail: string }> = [
    { seconds: 120, warning: "two_minutes", detail: "Two minutes remaining." },
    { seconds: 30, warning: "thirty_seconds", detail: "Thirty seconds remaining." },
  ];
  for (const threshold of thresholds) {
    if (
      previousRemaining > threshold.seconds &&
      state.remainingSeconds <= threshold.seconds &&
      !state.warningsShown.includes(threshold.warning)
    ) {
      state.warningsShown.push(threshold.warning);
      appendTimeline(state, {
        elapsedSecond: elapsedSecond(state, station),
        type: "clock_warning",
        title: "Time warning",
        detail: threshold.detail,
      });
    }
  }

  const elapsedPercent = (elapsedSecond(state, station) / station.clockSeconds) * 100;
  if (
    state.remainingSeconds > 0 &&
    elapsedPercent >= station.curveball.triggerAtPercentClock &&
    state.curveball.status === "dormant"
  ) {
    activateCurveball(state, station, "clock");
  }

  if (state.remainingSeconds === 0 && !state.warningsShown.includes("final_bell")) {
    state.warningsShown.push("final_bell");
    appendTimeline(state, {
      elapsedSecond: station.clockSeconds,
      type: "clock_warning",
      title: "Final bell",
      detail: "The station clock reached zero.",
    });
    endRoom(state, station, "time");
  }
}

function addRapportPoint(
  state: OsceState,
  station: OsceStation,
  before: number,
  reason: string,
  cardId: string | null,
): void {
  if (state.rapport === before) return;
  state.rapportHistory.push({
    elapsedSecond: elapsedSecond(state, station),
    actionNumber: studentInteractionCount(state),
    value: state.rapport,
    delta: state.rapport - before,
    reason,
    cardId,
  });
}

function progressCueWindows(state: OsceState, station: OsceStation, card: OsceCard): void {
  const actionNumber = studentInteractionCount(state);
  for (const cueState of state.cueStates) {
    if (cueState.status !== "active") continue;
    const cue = station.cues.find((entry) => entry.id === cueState.cueId);
    if (!cue) continue;

    if (cue.pickupCardIds.includes(card.id)) {
      cueState.status = "picked";
      cueState.resolvedAtAction = actionNumber;
      cueState.resolvedAtSecond = elapsedSecond(state, station);
      appendTimeline(state, {
        elapsedSecond: elapsedSecond(state, station),
        type: "cue_picked",
        title: "Patient cue picked up",
        detail: cue.patientLine,
        cueId: cue.id,
        cardId: card.id,
      });
      continue;
    }

    cueState.actionsRemaining -= 1;
    if (cueState.actionsRemaining > 0) continue;
    cueState.status = "missed";
    cueState.resolvedAtAction = actionNumber;
    cueState.resolvedAtSecond = elapsedSecond(state, station);
    state.rapport = clamp(state.rapport - cue.missedRapportPenalty, 0, 100);
    appendTimeline(state, {
      elapsedSecond: elapsedSecond(state, station),
      type: "cue_missed",
      title: "Patient cue missed",
      detail: cue.patientLine,
      cueId: cue.id,
    });
  }
}

function triggerAuthoredCue(state: OsceState, station: OsceStation, card: OsceCard): string | null {
  if (!card.triggersCue) return null;
  if (state.cueStates.some((entry) => entry.cueId === card.triggersCue)) return null;
  const cue = station.cues.find((entry) => entry.id === card.triggersCue);
  if (!cue) return null;
  const completed = completedCardIds(state);
  const prerequisitesMet = cue.requiresCardIds.every((id) => completed.has(id));
  if (
    !prerequisitesMet ||
    !meetsRapportBand(getRapportBand(state.rapport), cue.minimumRapportBand)
  ) {
    return null;
  }

  state.cueStates.push({
    cueId: cue.id,
    status: "active",
    triggeredAtAction: studentInteractionCount(state),
    triggeredAtSecond: elapsedSecond(state, station),
    actionsRemaining: cue.windowActions,
    resolvedAtAction: null,
    resolvedAtSecond: null,
  });
  appendTimeline(state, {
    elapsedSecond: elapsedSecond(state, station),
    type: "cue",
    title: cue.type === "emotional" ? "Emotional cue" : "Informational cue",
    detail: cue.patientLine,
    cueId: cue.id,
    cardId: card.id,
  });
  return cue.patientLine;
}

function determineExpression(state: OsceState, card: OsceCard): PatientExpression {
  if (card.rapportDelta <= -9 || card.style === "judgmental") return "irritated";
  if (state.curveball.status === "pending") return "worried";
  if (card.expression === "tearful") return "tearful";
  if (state.rapport < 35) return "guarded";
  if (card.expression) return card.expression;
  if (card.style === "empathic" && state.rapport > 65) return "relieved";
  if (card.category === "history_of_symptom") return "in_pain";
  return state.rapport > 65 ? "relieved" : "neutral";
}

export function estimateFreeFormTimeCost(studentInput: string, patientResponse: string): number {
  const words = `${studentInput} ${patientResponse}`.trim().split(/\s+/).filter(Boolean).length;
  return clamp(Math.ceil(words / 2.5), 8, 35);
}

function validateEffectIds(
  values: readonly string[],
  allowed: ReadonlySet<string>,
  field: string,
): string[] {
  const unique = [...new Set(values)];
  const unknown = unique.find((value) => !allowed.has(value));
  if (unknown) throw new OsceEngineError(`Unknown ${field} ID: ${unknown}.`);
  return unique;
}

function progressFreeFormCueWindows(
  state: OsceState,
  station: OsceStation,
  pickedCueIds: ReadonlySet<string>,
): void {
  const actionNumber = studentInteractionCount(state);
  for (const cueState of state.cueStates) {
    if (cueState.status !== "active") continue;
    const cue = station.cues.find((entry) => entry.id === cueState.cueId);
    if (!cue) continue;
    if (pickedCueIds.has(cue.id)) {
      cueState.status = "picked";
      cueState.resolvedAtAction = actionNumber;
      cueState.resolvedAtSecond = elapsedSecond(state, station);
      appendTimeline(state, {
        elapsedSecond: elapsedSecond(state, station),
        type: "cue_picked",
        title: "Patient cue picked up",
        detail: cue.patientLine,
        cueId: cue.id,
      });
      continue;
    }
    cueState.actionsRemaining -= 1;
    if (cueState.actionsRemaining > 0) continue;
    cueState.status = "missed";
    cueState.resolvedAtAction = actionNumber;
    cueState.resolvedAtSecond = elapsedSecond(state, station);
    state.rapport = clamp(state.rapport - cue.missedRapportPenalty, 0, 100);
    appendTimeline(state, {
      elapsedSecond: elapsedSecond(state, station),
      type: "cue_missed",
      title: "Patient cue missed",
      detail: cue.patientLine,
      cueId: cue.id,
    });
  }
}

function freeFormExpression(
  rating: OsceInteractionRating,
  suggested: PatientExpression,
  rapport: number,
): PatientExpression {
  if (rating === "bad" && (suggested === "relieved" || suggested === "neutral")) {
    return "irritated";
  }
  if (rating === "good" && suggested === "irritated") return rapport < 35 ? "guarded" : "neutral";
  if (rapport < 35 && (suggested === "relieved" || suggested === "neutral")) return "guarded";
  if (rapport <= 65 && suggested === "relieved") return "neutral";
  return suggested;
}

export function applyFreeFormInteraction(
  state: OsceState,
  station: OsceStation,
  effect: FreeFormInteractionEffect,
): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  if (state.interactions.some((interaction) => interaction.id === effect.interactionId)) {
    return state;
  }
  const studentInput = effect.studentInput.trim();
  const patientResponse = effect.patientResponse.trim();
  if (!studentInput || studentInput.length > 1200) {
    throw new OsceEngineError("Free-form input must contain 1-1200 characters.");
  }
  if (!patientResponse) throw new OsceEngineError("The patient response cannot be empty.");

  const cardIds = new Set(station.cards.map((card) => card.id));
  const factIds = new Set(Object.keys(station.facts));
  const checklistIds = new Set(station.checklist.map((item) => item.id));
  const cueIds = new Set(station.cues.map((cue) => cue.id));
  const matchedCardIds = validateEffectIds(effect.matchedCardIds, cardIds, "card");
  const factsDisclosed = validateEffectIds(effect.factsDisclosed, factIds, "fact");
  const objectivesSatisfied = validateEffectIds(
    effect.objectivesSatisfied,
    checklistIds,
    "checklist",
  );
  const objectivesPenalised = validateEffectIds(
    effect.objectivesPenalised,
    checklistIds,
    "checklist",
  );
  const cuePickups = validateEffectIds(effect.cuePickups, cueIds, "cue");
  if (
    effect.curveballResponseCardId !== null &&
    !station.curveball.responseCardIds.includes(effect.curveballResponseCardId)
  ) {
    throw new OsceEngineError("Unknown curveball response card ID.");
  }

  const next = cloneState(state);
  const actionNumber = studentInteractionCount(next) + 1;
  const startedAtSecond = elapsedSecond(next, station);
  const previousRemaining = next.remainingSeconds;
  const timeCostSec = estimateFreeFormTimeCost(studentInput, patientResponse);
  next.remainingSeconds = Math.max(0, next.remainingSeconds - timeCostSec);
  const completedAtSecond = elapsedSecond(next, station);
  const rapportBefore = next.rapport;
  const rapportDelta =
    effect.interactionRating === "good" ? 4 : effect.interactionRating === "bad" ? -8 : 0;
  next.rapport = clamp(next.rapport + rapportDelta, 0, 100);
  next.revealedFactIds = [...new Set([...next.revealedFactIds, ...factsDisclosed])];

  const evidenceId = `freeform:${effect.interactionId}`;
  for (const checklistItemId of objectivesSatisfied) {
    if (!next.checklistAchievements[checklistItemId]) {
      next.checklistAchievements[checklistItemId] = {
        checklistItemId,
        cardId: evidenceId,
        actionNumber,
        elapsedSecond: completedAtSecond,
      };
    }
  }
  for (const checklistItemId of objectivesPenalised) {
    next.checklistPenalties.push({
      checklistItemId,
      cardId: evidenceId,
      actionNumber,
      elapsedSecond: completedAtSecond,
    });
  }

  next.interactions.push({
    id: effect.interactionId,
    source: "free_form",
    actionNumber,
    inputKind: effect.inputKind,
    studentText: studentInput,
    patientResponse,
    interactionRating: effect.interactionRating,
    avatarExpression: effect.avatarExpression,
    matchedCardIds,
    revealedFactIds: factsDisclosed,
    satisfiedChecklistItemIds: objectivesSatisfied,
    penalisedChecklistItemIds: objectivesPenalised,
    cuePickupIds: cuePickups,
    timeCostSec,
    elapsedSecond: completedAtSecond,
  });
  next.latestPatientLine = patientResponse;
  next.idleRealSeconds = 0;

  appendTimeline(next, {
    elapsedSecond: completedAtSecond,
    type: "action",
    title: studentInput,
    detail: patientResponse,
    checklistItemIds: objectivesSatisfied,
  });

  progressFreeFormCueWindows(next, station, new Set(cuePickups));
  const triggeredCueLines: string[] = [];
  for (const cardId of matchedCardIds) {
    const card = station.cards.find((entry) => entry.id === cardId);
    if (!card) continue;
    const cueLine = triggerAuthoredCue(next, station, card);
    if (cueLine && !patientResponse.includes(cueLine)) triggeredCueLines.push(cueLine);
  }
  if (triggeredCueLines.length) {
    next.latestPatientLine = [patientResponse, ...triggeredCueLines].join("\n\n");
  }

  const curveballResponseId = effect.curveballResponseCardId;
  if (
    state.curveball.status === "pending" &&
    curveballResponseId &&
    station.curveball.responseCardIds.includes(curveballResponseId)
  ) {
    next.curveball.status = "responded";
    next.curveball.responseCardId = curveballResponseId;
  } else if (
    matchedCardIds.some((id) => station.cards.find((card) => card.id === id)?.triggersCurveball)
  ) {
    activateCurveball(next, station, "card");
  }

  for (const failure of station.criticalFails) {
    if (
      failure.trigger === "action" &&
      matchedCardIds.some((cardId) => failure.triggeredBy.includes(cardId))
    ) {
      addCriticalFail(next, station, failure.id);
    }
  }

  const representativeCard = matchedCardIds[0] ?? evidenceId;
  const reaction = resolveExaminerReaction({
    sessionSeed: next.sessionSeed,
    actionNumber,
    mode: next.mode,
    cardStyle:
      effect.interactionRating === "good"
        ? "empathic"
        : effect.interactionRating === "bad"
          ? "dismissive"
          : "closed",
    authoredSignal:
      effect.interactionRating === "good"
        ? "impressed"
        : effect.interactionRating === "bad"
          ? "slight_frown"
          : "none",
    satisfiedCount: objectivesSatisfied.length,
    penalisedCount: objectivesPenalised.length,
    remainingPercent: (next.remainingSeconds / station.clockSeconds) * 100,
    recentProgress: objectivesSatisfied.length > 0,
    missedCue: next.cueStates.some(
      (cue) => cue.status === "missed" && cue.resolvedAtAction === actionNumber,
    ),
    triggeredCriticalFail: next.criticalFailIds.length > state.criticalFailIds.length,
    coachingLine: null,
  });
  next.examinerReactions.push({
    id: `osce_reaction_${actionNumber}`,
    actionId: effect.interactionId,
    actionNumber,
    cardId: representativeCard,
    expression: reaction.expression,
    cause: reaction.cause,
    causeLabel: reaction.causeLabel,
    isNoise: reaction.isNoise,
    delayMs: reaction.delayMs,
    triggeredAtSecond: completedAtSecond,
    coachLine: reaction.coachLine,
  });

  addRapportPoint(next, station, rapportBefore, studentInput, evidenceId);
  next.patientExpression = freeFormExpression(
    effect.interactionRating,
    effect.avatarExpression,
    next.rapport,
  );
  processClockTransitions(next, station, previousRemaining);
  return next;
}

export function selectOsceCard(state: OsceState, station: OsceStation, cardId: string): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  const card = station.cards.find((entry) => entry.id === cardId);
  if (!card) throw new OsceEngineError(`Unknown OSCE card: ${cardId}.`);
  if (!getAvailableCards(state, station).some((entry) => entry.id === cardId)) {
    throw new OsceEngineError(`Card ${cardId} is not currently available.`);
  }

  const next = cloneState(state);
  const actionNumber = studentInteractionCount(next) + 1;
  const missedCueCountBefore = next.cueStates.filter((cue) => cue.status === "missed").length;
  const criticalFailCountBefore = next.criticalFailIds.length;
  const startedAtSecond = elapsedSecond(next, station);
  const previousRemaining = next.remainingSeconds;
  next.remainingSeconds = Math.max(0, next.remainingSeconds - card.timeCostSec);
  const completedAtSecond = elapsedSecond(next, station);
  const rapportBefore = next.rapport;
  const replyBand = getRapportBand(rapportBefore);
  const reply = card.replies[replyBand];
  const sensitivePenalty =
    card.sensitive && rapportBefore < SENSITIVE_RAPPORT_THRESHOLD ? card.earlyRapportPenalty : 0;
  next.rapport = clamp(next.rapport + card.rapportDelta - sensitivePenalty, 0, 100);

  const revealed = [...card.revealsFacts];
  if (
    card.conditionalFactReveal &&
    meetsRapportBand(replyBand, card.conditionalFactReveal.minimumRapportBand)
  ) {
    revealed.push(...card.conditionalFactReveal.factIds);
  }
  next.revealedFactIds = [...new Set([...next.revealedFactIds, ...revealed])];

  for (const checklistItemId of card.satisfies) {
    if (!next.checklistAchievements[checklistItemId]) {
      next.checklistAchievements[checklistItemId] = {
        checklistItemId,
        cardId: card.id,
        actionNumber,
        elapsedSecond: completedAtSecond,
      };
    }
  }
  for (const checklistItemId of card.penalises) {
    next.checklistPenalties.push({
      checklistItemId,
      cardId: card.id,
      actionNumber,
      elapsedSecond: completedAtSecond,
    });
  }

  const completedAction: CompletedOsceAction = {
    actionNumber,
    cardId: card.id,
    category: card.category,
    startedAtSecond,
    completedAtSecond,
    timeCostSec: card.timeCostSec,
    replyBand,
    reply,
    revealedFactIds: [...new Set(revealed)],
    satisfiedChecklistItemIds: [...card.satisfies],
    penalisedChecklistItemIds: [...card.penalises],
    rapportBefore,
    rapportAfter: next.rapport,
    examinerSignal: card.examinerReaction,
    wasPoorTechnique: poorStyles.has(card.style),
  };
  next.completedActions.push(completedAction);
  next.interactions.push({
    id: `guided:${card.id}:${actionNumber}`,
    source: "guided",
    actionNumber,
    inputKind: card.inputKind ?? (card.label.trim().endsWith("?") ? "question" : "statement"),
    studentText: card.label,
    patientResponse: reply,
    cardId: card.id,
    elapsedSecond: completedAtSecond,
  });
  next.latestPatientLine = reply;
  next.idleRealSeconds = 0;

  appendTimeline(next, {
    elapsedSecond: completedAtSecond,
    type: "action",
    title: card.label,
    detail: reply,
    cardId: card.id,
    checklistItemIds: [...card.satisfies],
  });

  progressCueWindows(next, station, card);
  const cueLine = triggerAuthoredCue(next, station, card);
  if (cueLine) next.latestPatientLine = `${reply}\n\n${cueLine}`;

  if (state.curveball.status === "pending" && station.curveball.responseCardIds.includes(card.id)) {
    next.curveball.status = "responded";
    next.curveball.responseCardId = card.id;
  } else if (card.triggersCurveball) {
    activateCurveball(next, station, "card");
  }

  for (const failure of station.criticalFails) {
    if (failure.trigger === "action" && failure.triggeredBy.includes(card.id)) {
      addCriticalFail(next, station, failure.id);
    }
  }

  const missedCue =
    next.cueStates.filter((cue) => cue.status === "missed").length > missedCueCountBefore;
  const triggeredCriticalFail = next.criticalFailIds.length > criticalFailCountBefore;
  const recentActionFloor = Math.max(1, actionNumber - 2);
  const recentProgress = Object.values(next.checklistAchievements).some(
    (achievement) => achievement.actionNumber >= recentActionFloor,
  );
  const coachingChecklistId = card.penalises[0] ?? card.satisfies[0];
  const coachingLine = coachingChecklistId
    ? (station.checklist.find((item) => item.id === coachingChecklistId)?.coachingLine ?? null)
    : null;
  const reaction = resolveExaminerReaction({
    sessionSeed: next.sessionSeed,
    actionNumber,
    mode: next.mode,
    cardStyle: card.style,
    authoredSignal: card.examinerReaction,
    satisfiedCount: card.satisfies.length,
    penalisedCount: card.penalises.length,
    remainingPercent: (next.remainingSeconds / station.clockSeconds) * 100,
    recentProgress,
    missedCue,
    triggeredCriticalFail,
    coachingLine,
  });
  next.examinerReactions.push({
    id: `osce_reaction_${actionNumber}`,
    actionId: `${card.id}:${actionNumber}`,
    actionNumber,
    cardId: card.id,
    expression: reaction.expression,
    cause: reaction.cause,
    causeLabel: reaction.causeLabel,
    isNoise: reaction.isNoise,
    delayMs: reaction.delayMs,
    triggeredAtSecond: completedAtSecond,
    coachLine: reaction.coachLine,
  });

  completedAction.rapportAfter = next.rapport;
  addRapportPoint(
    next,
    station,
    rapportBefore,
    sensitivePenalty > 0
      ? `${card.label} (including an early sensitive-question penalty)`
      : card.label,
    card.id,
  );
  next.patientExpression = determineExpression(next, card);
  processClockTransitions(next, station, previousRemaining);
  return next;
}

export function markStudentActive(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  if (state.phase !== "room") return state;
  const next = cloneState(state);
  next.idleRealSeconds = 0;
  return next;
}

export function advanceIdleTime(
  state: OsceState,
  station: OsceStation,
  realSeconds: number,
): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  if (realSeconds < 0) throw new OsceEngineError("Idle time cannot move backwards.");
  if (realSeconds === 0) return state;

  const next = cloneState(state);
  const previousIdle = next.idleRealSeconds;
  next.idleRealSeconds += realSeconds;
  let simulatedSeconds = 0;

  if (next.mode === "exam") {
    simulatedSeconds = Math.floor(next.idleRealSeconds) - Math.floor(previousIdle);
  } else if (next.mode === "practice") {
    const threshold = station.idleDrift.startsAfterRealSeconds;
    const ratio = station.idleDrift.realSecondsPerSimulatedSecond;
    const previousEligible = Math.max(0, previousIdle - threshold);
    const nextEligible = Math.max(0, next.idleRealSeconds - threshold);
    simulatedSeconds = Math.floor(nextEligible / ratio) - Math.floor(previousEligible / ratio);
  } else if (!station.idleDrift.pausedInLearn) {
    const ratio = station.idleDrift.realSecondsPerSimulatedSecond;
    simulatedSeconds = Math.floor(next.idleRealSeconds / ratio) - Math.floor(previousIdle / ratio);
  }

  if (simulatedSeconds <= 0) return next;
  const previousRemaining = next.remainingSeconds;
  next.remainingSeconds = Math.max(0, next.remainingSeconds - simulatedSeconds);
  processClockTransitions(next, station, previousRemaining);
  return next;
}

export function synchronizeElapsedSecond(
  state: OsceState,
  station: OsceStation,
  targetElapsedSecond: number,
): OsceState {
  assertState(state, station);
  if (!Number.isFinite(targetElapsedSecond)) {
    throw new OsceEngineError("Elapsed station time must be a finite number.");
  }
  if (state.phase !== "room" || state.status !== "active") return state;
  const targetRemaining = clamp(
    station.clockSeconds - Math.floor(targetElapsedSecond),
    0,
    state.remainingSeconds,
  );
  if (targetRemaining === state.remainingSeconds) return state;
  const next = cloneState(state);
  const previousRemaining = next.remainingSeconds;
  next.remainingSeconds = targetRemaining;
  processClockTransitions(next, station, previousRemaining);
  return next;
}

export function endConsultation(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  const next = cloneState(state);
  endRoom(next, station, "student");
  return next;
}

export function requestNudge(
  state: OsceState,
  station: OsceStation,
  options: NudgeOptions = {},
): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  if (state.mode === "exam") throw new OsceEngineError("Hints are unavailable in Exam mode.");
  const nudge = station.nudges[state.nudgesUsed.length];
  if (!nudge) throw new OsceEngineError("All available nudges have already been used.");
  const next = cloneState(state);
  const pointCost = state.mode === "learn" ? 0 : nudge.pointCost;
  const atSecond =
    options.atSecond === undefined
      ? elapsedSecond(next, station)
      : clamp(Math.floor(options.atSecond), 0, station.clockSeconds);
  next.nudgesUsed.push({
    tier: nudge.tier,
    pointCost,
    text: nudge.text,
    elapsedSecond: atSecond,
    ...(options.cardId ? { cardId: options.cardId } : {}),
  });
  next.interactions.push({
    id: `nudge:${nudge.tier}:${next.nudgesUsed.length}`,
    source: "nudge",
    actionNumber: studentInteractionCount(next),
    text: nudge.text,
    elapsedSecond: atSecond,
  });
  appendTimeline(next, {
    elapsedSecond: atSecond,
    type: "nudge",
    title: state.mode === "learn" ? `Coach tip ${nudge.tier}` : `Hint ${nudge.tier}`,
    detail: nudge.text,
  });
  return next;
}

export function requestContextualNudge(
  state: OsceState,
  station: OsceStation,
  text: string,
  options: NudgeOptions = {},
): OsceState {
  const trimmed = text.trim();
  if (!trimmed) return requestNudge(state, station, options);
  const next = requestNudge(state, station, options);
  const nudge = next.nudgesUsed.at(-1);
  const interaction = next.interactions.at(-1);
  const timeline = next.timeline.at(-1);
  if (nudge) nudge.text = trimmed;
  if (interaction?.source === "nudge") interaction.text = trimmed;
  if (timeline?.type === "nudge") timeline.detail = trimmed;
  return next;
}

export function scoreExaminerQuestion(
  question: ExaminerQuestion,
  selectedOptionIds: readonly string[],
): number {
  const selected = new Set(selectedOptionIds);
  const correct = question.options.filter((option) => option.correct);
  const correctSelected = correct.filter((option) => selected.has(option.id)).length;
  const incorrectSelected = question.options.filter(
    (option) => !option.correct && selected.has(option.id),
  ).length;
  return Math.round(clamp((correctSelected - incorrectSelected) / correct.length, 0, 1) * 100);
}

function isChecklistAwarded(state: OsceState, checklistItemId: string): boolean {
  return (
    Boolean(state.checklistAchievements[checklistItemId]) &&
    !state.checklistPenalties.some((penalty) => penalty.checklistItemId === checklistItemId)
  );
}

function checklistDomainScores(
  state: OsceState,
  station: OsceStation,
): Record<ChecklistDomain, number> {
  return Object.fromEntries(
    station.rubricDomains.map(({ id: domain }) => {
      const items = station.checklist.filter((item) => item.domain === domain);
      const total = items.reduce((sum, item) => sum + item.weight, 0);
      const earned = items.reduce(
        (sum, item) => sum + (isChecklistAwarded(state, item.id) ? item.weight : 0),
        0,
      );
      return [domain, total ? Math.round((earned / total) * 100) : 100];
    }),
  ) as Record<ChecklistDomain, number>;
}

function ratingFromScore(score: number, station: OsceStation): GlobalRating {
  const thresholds = station.ratingThresholds;
  if (score >= thresholds.excellent) return "excellent";
  if (score >= thresholds.good) return "good";
  if (score >= thresholds.pass) return "pass";
  if (score >= thresholds.borderline) return "borderline";
  return "clear_fail";
}

function capAtBorderline(rating: GlobalRating): GlobalRating {
  return rating === "excellent" || rating === "good" || rating === "pass" ? "borderline" : rating;
}

export function calculateOsceResult(state: OsceState, station: OsceStation): OsceResult {
  assertState(state, station);
  const checklistTotalWeight = station.checklist.reduce((sum, item) => sum + item.weight, 0);
  const checklistEarnedWeight = station.checklist.reduce(
    (sum, item) => sum + (isChecklistAwarded(state, item.id) ? item.weight : 0),
    0,
  );
  const checklist = Math.round((checklistEarnedWeight / checklistTotalWeight) * 100);
  const domainScores = checklistDomainScores(state, station);
  const rapport = state.rapport;
  const communicationDomain =
    domainScores["communication"] ??
    Math.round(
      Object.values(domainScores).reduce((sum, value) => sum + value, 0) /
        Math.max(1, Object.keys(domainScores).length),
    );
  const communication = Math.round(communicationDomain * 0.65 + rapport * 0.35);

  const keyItems = station.checklist.filter(
    (item) => item.criticalFailIfMissing || item.weight >= 4,
  );
  const keyCompletion = keyItems.length
    ? (keyItems.filter((item) => isChecklistAwarded(state, item.id)).length / keyItems.length) * 100
    : 100;
  const wastedSeconds = state.completedActions
    .filter((action) => action.wasPoorTechnique)
    .reduce((sum, action) => sum + action.timeCostSec, 0);
  const freeFormWastedSeconds = state.interactions
    .filter(
      (interaction): interaction is FreeFormConsultationInteraction =>
        interaction.source === "free_form" && interaction.interactionRating === "bad",
    )
    .reduce((sum, interaction) => sum + interaction.timeCostSec, 0);
  const totalWastedSeconds = wastedSeconds + freeFormWastedSeconds;
  const efficiency = clamp(100 - (totalWastedSeconds / station.clockSeconds) * 200, 0, 100);
  const timeManagement = Math.round(keyCompletion * 0.7 + efficiency * 0.3);

  const examinerQuestions = station.examinerQuestions.length
    ? Math.round(
        station.examinerQuestions.reduce(
          (sum, question) =>
            sum +
            (state.examinerAnswers.find((answer) => answer.questionId === question.id)
              ?.scorePercent ?? 0),
          0,
        ) / station.examinerQuestions.length,
      )
    : 100;
  const nudgePenalty = state.nudgesUsed.reduce((sum, nudge) => sum + nudge.pointCost, 0);
  const weights = station.ratingThresholds.componentWeights;
  const composite = Math.round(
    clamp(
      checklist * weights.checklist +
        communication * weights.communication +
        timeManagement * weights.timeManagement +
        examinerQuestions * weights.examinerQuestions -
        nudgePenalty,
      0,
      100,
    ),
  );
  const uncappedRating = ratingFromScore(composite, station);

  let rating = uncappedRating;
  let ratingReason =
    "The rating reflects checklist coverage, communication, time use and examiner questions.";
  if (state.criticalFailIds.length) {
    rating = "clear_fail";
    ratingReason = "A critical fail caps the global rating at Clear Fail.";
  } else {
    const caps = station.ratingThresholds.communicationCaps;
    if (
      rapport < caps.borderlineIfRapportBelow ||
      communication < caps.borderlineIfCommunicationBelow
    ) {
      const capped = capAtBorderline(rating);
      if (capped !== rating) {
        rating = capped;
        ratingReason =
          "Poor rapport or communication capped an otherwise higher score at Borderline.";
      }
    }
  }

  return {
    rating,
    uncappedRating,
    ratingReason,
    criticalFailIds: [...state.criticalFailIds],
    score: {
      checklist,
      communication,
      rapport,
      timeManagement,
      examinerQuestions,
      nudgePenalty,
      composite,
      checklistEarnedWeight,
      checklistTotalWeight,
      wastedSeconds: totalWastedSeconds,
      domainScores,
    },
  };
}

function vivaRemaining(state: OsceState, station: OsceStation): number {
  return state.vivaSecondsRemaining ?? station.vivaSeconds;
}

function assertVivaActive(state: OsceState): void {
  if (state.phase !== "examiner_questions" || state.status !== "active") {
    throw new OsceEngineError("Examiner questions are not currently active.");
  }
}

function vivaElapsedSecond(state: OsceState, station: OsceStation): number {
  return (
    station.clockSeconds -
    state.remainingSeconds +
    (station.vivaSeconds - vivaRemaining(state, station))
  );
}

function completeStation(next: OsceState, station: OsceStation, reason: VivaEndReason): void {
  for (const question of station.examinerQuestions) {
    if (next.examinerAnswers.some((answer) => answer.questionId === question.id)) continue;
    next.examinerAnswers.push({
      questionId: question.id,
      selectedOptionIds: [],
      scorePercent: 0,
      answeredAtSecond: vivaElapsedSecond(next, station),
      unanswered: true,
    });
  }
  next.vivaEndReason = reason;
  if (reason !== "answered") {
    appendTimeline(next, {
      elapsedSecond: vivaElapsedSecond(next, station),
      type: "viva_ended",
      title: reason === "time" ? "Viva time called" : "Viva finished early",
      detail:
        reason === "time"
          ? "The station bell ended the examiner viva."
          : "The student finished the viva before all questions were answered.",
    });
  }
  next.phase = "debrief";
  next.status = "complete";
  next.finalResult = calculateOsceResult(next, station);
  appendTimeline(next, {
    elapsedSecond: vivaElapsedSecond(next, station),
    type: "result",
    title: "Station complete",
    detail: next.finalResult.rating,
  });
}

function recordExaminerAnswer(
  state: OsceState,
  station: OsceStation,
  question: ExaminerQuestion,
  answer: Omit<ExaminerAnswer, "answeredAtSecond" | "questionId">,
): OsceState {
  const next = cloneState(state);
  next.examinerAnswers.push({
    ...answer,
    questionId: question.id,
    answeredAtSecond: vivaElapsedSecond(next, station),
  });
  appendTimeline(next, {
    elapsedSecond: vivaElapsedSecond(next, station),
    type: "examiner_answer",
    title: question.prompt,
    detail: `${answer.scorePercent}% for this examiner question.`,
  });
  if (next.examinerAnswers.length === station.examinerQuestions.length) {
    completeStation(next, station, "answered");
  }
  return next;
}

function findOpenQuestion(
  state: OsceState,
  station: OsceStation,
  questionId: string,
): ExaminerQuestion {
  assertVivaActive(state);
  if (state.examinerAnswers.some((answer) => answer.questionId === questionId)) {
    throw new OsceEngineError("This examiner question has already been answered.");
  }
  const question = station.examinerQuestions.find((entry) => entry.id === questionId);
  if (!question) throw new OsceEngineError(`Unknown examiner question: ${questionId}.`);
  return question;
}

export function answerExaminerQuestion(
  state: OsceState,
  station: OsceStation,
  questionId: string,
  selectedOptionIds: string[],
): OsceState {
  assertState(state, station);
  const question = findOpenQuestion(state, station, questionId);
  const uniqueSelections = [...new Set(selectedOptionIds)];
  if (!uniqueSelections.length) throw new OsceEngineError("Select at least one answer option.");
  if (question.type === "single" && uniqueSelections.length !== 1) {
    throw new OsceEngineError("This examiner question accepts one answer.");
  }
  const optionIds = new Set(question.options.map((option) => option.id));
  if (uniqueSelections.some((id) => !optionIds.has(id))) {
    throw new OsceEngineError("The answer includes an unknown option.");
  }
  return recordExaminerAnswer(state, station, question, {
    selectedOptionIds: uniqueSelections,
    scorePercent: scoreExaminerQuestion(question, uniqueSelections),
  });
}

/** A validated free-text viva grade (marking-point IDs already checked). */
export interface ExaminerTextGrade {
  questionId: string;
  responseText: string;
  followUpPrompt: string | null;
  followUpText: string | null;
  awardedPointIds: string[];
  evidence: Array<{ pointId: string; quote: string }>;
  feedback: string;
  uncertain: boolean;
  /** Marks awarded for this question, computed from the marking points. */
  marksAwarded: number;
}

export function answerExaminerQuestionText(
  state: OsceState,
  station: OsceStation,
  grade: ExaminerTextGrade,
): OsceState {
  assertState(state, station);
  const question = findOpenQuestion(state, station, grade.questionId);
  const marks = examinerQuestionMarks(question);
  return recordExaminerAnswer(state, station, question, {
    selectedOptionIds: [],
    scorePercent: Math.round(clamp(grade.marksAwarded / Math.max(marks, 0.0001), 0, 1) * 100),
    responseText: grade.responseText,
    followUpPrompt: grade.followUpPrompt,
    followUpText: grade.followUpText,
    awardedPointIds: grade.awardedPointIds,
    evidence: grade.evidence,
    feedback: grade.feedback,
    uncertain: grade.uncertain,
  });
}

/** Viva clock: runs in Practice and Exam; Learn mode pauses it. */
export function advanceVivaTime(
  state: OsceState,
  station: OsceStation,
  realSeconds: number,
): OsceState {
  assertState(state, station);
  if (state.phase !== "examiner_questions" || state.status !== "active") return state;
  if (realSeconds < 0) throw new OsceEngineError("Viva time cannot move backwards.");
  if (state.mode === "learn" || realSeconds === 0) return state;
  const next = cloneState(state);
  next.vivaSecondsRemaining = Math.max(0, vivaRemaining(next, station) - realSeconds);
  if (next.vivaSecondsRemaining === 0) completeStation(next, station, "time");
  return next;
}

export function finishViva(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  assertVivaActive(state);
  const next = cloneState(state);
  completeStation(next, station, "student");
  return next;
}

/** Live voice runs on real time: no simulated card costs or idle drift. */
export function advanceRealTime(
  state: OsceState,
  station: OsceStation,
  realSeconds: number,
): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  if (realSeconds < 0) throw new OsceEngineError("Station time cannot move backwards.");
  if (realSeconds === 0) return state;
  const next = cloneState(state);
  const previousRemaining = next.remainingSeconds;
  next.remainingSeconds = Math.max(0, next.remainingSeconds - Math.floor(realSeconds));
  next.idleRealSeconds = 0;
  processClockTransitions(next, station, previousRemaining);
  return next;
}

/** Mark the timed curveball as asked in a voice consultation (stage direction sent). */
export function triggerCurveballForVoice(state: OsceState, station: OsceStation): OsceState {
  assertState(state, station);
  if (state.curveball.status !== "dormant" || state.phase !== "room") return state;
  const next = cloneState(state);
  activateCurveball(next, station, "clock");
  return next;
}

const VOICE_RAPPORT_DELTA: Record<OsceInteractionRating, number> = { good: 4, neutral: 0, bad: -8 };

/**
 * Apply a server-validated voice evaluation. Clock time is taken from the
 * evaluation (real elapsed seconds); every ID has already been checked by the
 * server, and is re-checked here so the engine can never award unknown items.
 */
export function applyVoiceEvaluation(
  state: OsceState,
  station: OsceStation,
  evaluation: VoiceConsultationEvaluation,
): OsceState {
  assertState(state, station);
  assertRoomActive(state);
  const checklistIds = new Set(station.checklist.map((item) => item.id));
  const factIds = new Set(Object.keys(station.facts));
  const cardIds = new Set(station.cards.map((card) => card.id));
  const cueIds = new Set(station.cues.map((cue) => cue.id));
  validateEffectIds(
    evaluation.awards.map((award) => award.itemId),
    checklistIds,
    "checklist",
  );
  validateEffectIds(
    evaluation.penalties.map((penalty) => penalty.itemId),
    checklistIds,
    "checklist",
  );
  const factsDisclosed = validateEffectIds(evaluation.factsDisclosed, factIds, "fact");
  const matchedCardIds = validateEffectIds(evaluation.matchedCardIds, cardIds, "card");
  validateEffectIds(
    evaluation.cues.map((cue) => cue.cueId),
    cueIds,
    "cue",
  );
  const curveballCard = evaluation.curveball.responseCardId;
  if (curveballCard !== null && !station.curveball.responseCardIds.includes(curveballCard)) {
    throw new OsceEngineError("Unknown curveball response card ID.");
  }

  const next = cloneState(state);
  const transcript = [...evaluation.transcript].sort((left, right) => left.turn - right.turn);
  const secondOfTurn = (turn: number) =>
    Math.min(
      station.clockSeconds,
      transcript.find((entry) => entry.turn === turn)?.atSecond ?? evaluation.elapsedSeconds,
    );
  const previousRemaining = next.remainingSeconds;
  next.remainingSeconds = Math.max(
    0,
    Math.min(next.remainingSeconds, station.clockSeconds - Math.floor(evaluation.elapsedSeconds)),
  );
  const baseAction = studentInteractionCount(next);
  const ratings = new Map(evaluation.turnRatings.map((entry) => [entry.turn, entry.rating]));
  const studentTurns = transcript.filter((entry) => entry.speaker === "student");
  const actionOfTurn = new Map<number, number>();

  studentTurns.forEach((entry, index) => {
    const actionNumber = baseAction + index + 1;
    actionOfTurn.set(entry.turn, actionNumber);
    const reply = transcript.find(
      (candidate) => candidate.speaker === "patient" && candidate.turn > entry.turn,
    );
    const rating = ratings.get(entry.turn) ?? "neutral";
    const before = next.rapport;
    next.rapport = clamp(next.rapport + VOICE_RAPPORT_DELTA[rating], 0, 100);
    next.interactions.push({
      id: `voice:${evaluation.evaluationId}:${entry.turn}`,
      source: "voice",
      actionNumber,
      turn: entry.turn,
      studentText: entry.text,
      patientResponse: reply?.text ?? "",
      interactionRating: rating,
      elapsedSecond: Math.min(station.clockSeconds, entry.atSecond),
    });
    if (next.rapport !== before) {
      next.rapportHistory.push({
        elapsedSecond: Math.min(station.clockSeconds, entry.atSecond),
        actionNumber,
        value: next.rapport,
        delta: next.rapport - before,
        reason: entry.text.length > 80 ? `${entry.text.slice(0, 77)}…` : entry.text,
        cardId: null,
      });
    }
  });
  const actionAt = (turn: number) =>
    actionOfTurn.get(turn) ??
    actionOfTurn.get(studentTurns.filter((entry) => entry.turn <= turn).at(-1)?.turn ?? -1) ??
    baseAction;

  next.aiEvidence = { ...(next.aiEvidence ?? {}) };
  for (const award of evaluation.awards) {
    if (!next.checklistAchievements[award.itemId]) {
      next.checklistAchievements[award.itemId] = {
        checklistItemId: award.itemId,
        cardId: `voice:${evaluation.evaluationId}:${award.turn}`,
        actionNumber: actionAt(award.turn),
        elapsedSecond: secondOfTurn(award.turn),
      };
    }
    next.aiEvidence[award.itemId] = { quote: award.quote, uncertain: award.uncertain };
  }
  for (const penalty of evaluation.penalties) {
    next.checklistPenalties.push({
      checklistItemId: penalty.itemId,
      cardId: `voice:${evaluation.evaluationId}:${penalty.turn}`,
      actionNumber: actionAt(penalty.turn),
      elapsedSecond: secondOfTurn(penalty.turn),
    });
  }
  next.revealedFactIds = [...new Set([...next.revealedFactIds, ...factsDisclosed])];
  next.voiceMatchedCardIds = [...new Set([...(next.voiceMatchedCardIds ?? []), ...matchedCardIds])];
  next.unverifiedEvidence = [...(next.unverifiedEvidence ?? []), ...evaluation.unverified];

  for (const cue of evaluation.cues) {
    if (next.cueStates.some((entry) => entry.cueId === cue.cueId)) continue;
    const authored = station.cues.find((entry) => entry.id === cue.cueId)!;
    const picked = cue.pickedUpAtTurn !== null;
    next.cueStates.push({
      cueId: cue.cueId,
      status: picked ? "picked" : "missed",
      triggeredAtAction: actionAt(cue.raisedAtTurn),
      triggeredAtSecond: secondOfTurn(cue.raisedAtTurn),
      actionsRemaining: 0,
      resolvedAtAction: picked ? actionAt(cue.pickedUpAtTurn!) : actionAt(cue.raisedAtTurn) + 1,
      resolvedAtSecond: picked ? secondOfTurn(cue.pickedUpAtTurn!) : secondOfTurn(cue.raisedAtTurn),
    });
    appendTimeline(next, {
      elapsedSecond: secondOfTurn(cue.raisedAtTurn),
      type: picked ? "cue_picked" : "cue_missed",
      title: picked ? "Patient cue picked up" : "Patient cue missed",
      detail: authored.patientLine,
      cueId: cue.cueId,
    });
    if (!picked) next.rapport = clamp(next.rapport - authored.missedRapportPenalty, 0, 100);
  }

  if (evaluation.curveball.askedAtTurn !== null || next.curveball.status === "pending") {
    if (next.curveball.status === "dormant") {
      next.curveball = {
        status: "pending",
        triggeredAtSecond: secondOfTurn(evaluation.curveball.askedAtTurn ?? 0),
        triggeredBy: "clock",
        responseCardId: null,
      };
    }
    if (curveballCard) {
      next.curveball.status = "responded";
      next.curveball.responseCardId = curveballCard;
    }
  }
  for (const failure of station.criticalFails) {
    if (
      failure.trigger === "action" &&
      curveballCard &&
      failure.triggeredBy.includes(curveballCard)
    ) {
      addCriticalFail(next, station, failure.id);
    }
  }

  for (const entry of studentTurns) {
    appendTimeline(next, {
      elapsedSecond: Math.min(station.clockSeconds, entry.atSecond),
      type: "action",
      title: entry.text,
      detail:
        transcript.find(
          (candidate) => candidate.speaker === "patient" && candidate.turn > entry.turn,
        )?.text ?? "",
      checklistItemIds: evaluation.awards
        .filter((award) => award.turn === entry.turn)
        .map((award) => award.itemId),
    });
  }
  appendTimeline(next, {
    elapsedSecond: Math.min(station.clockSeconds, Math.floor(evaluation.elapsedSeconds)),
    type: "voice_evaluated",
    title: "Voice consultation assessed",
    detail: `${evaluation.awards.length} marking points evidenced from ${studentTurns.length} spoken turns.`,
  });
  next.timeline.sort((left, right) => left.elapsedSecond - right.elapsedSecond);
  next.latestPatientLine =
    transcript.filter((entry) => entry.speaker === "patient").at(-1)?.text ??
    next.latestPatientLine;
  processClockTransitions(next, station, previousRemaining);
  if (evaluation.endConsultation && next.phase === "room") endRoom(next, station, "student");
  return next;
}
