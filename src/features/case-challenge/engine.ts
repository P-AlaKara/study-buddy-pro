import type {
  CaseAction,
  CaseActionResult,
  ClueTier,
  MedicalCase,
  PatientExpression,
} from "./schema.js";
import { appliesToPatient, catalogueEntry } from "./catalogue/index.js";
import { DR_AMBROSE } from "./config.js";
import {
  applyVitalsDelta,
  arrivalVitals,
  clamp,
  finaliseResult,
  formatBloodPressure,
  interpolateVitals,
  knownFindings,
  resultText,
  selectVariant,
  type PatientMoment,
  type RuntimeVitals,
} from "./live-results.js";
import { isLowValueTest } from "./results/relevance.js";
import { completeLabs, resolveEntry } from "./results/resolve.js";
import { actionIndex, entryActions, planSteps, workbenchItem } from "./workbench.js";

export { applyVitalsDelta, formatBloodPressure, interpolateVitals, type RuntimeVitals };

export type GamePhase = "hook" | "investigate" | "commit" | "debrief";
export type GameStatus = "active" | "complete";
export type CaseOutcome = "diagnosed" | "missed" | "patient_lost";
export type EvidenceRelationship = "supports" | "against";

export type TimelineEventType =
  | "hook"
  | "case_started"
  | "action"
  | "clue"
  | "deterioration"
  | "warning"
  | "hint"
  | "differential"
  | "commit"
  | "outcome";

export interface TimelineEvent {
  id: string;
  timeMinute: number;
  type: TimelineEventType;
  title: string;
  detail: string;
  actionId?: string;
  /** The catalogue entry the student chose, when the action came from one. */
  entryId?: string;
  diagnosisId?: string;
  clueTier?: ClueTier;
  isKeyClue?: boolean;
  eventKey?: string;
}

export interface EvidenceRecord {
  actionId: string;
  label: string;
  result: string;
  discoveredAtMinute: number;
  clueTier: ClueTier;
  isKeyClue: boolean;
  supports: string[];
  against: string[];
}

export interface EvidenceTag {
  evidenceActionId: string;
  relationship: EvidenceRelationship;
  taggedAtMinute: number;
}

export interface DifferentialEntry {
  diagnosisId: string;
  rank: number;
  confidence: number;
  evidenceTags: EvidenceTag[];
}

export type DifferentialChangeType = "add" | "remove" | "rank" | "confidence" | "tag";

export interface DifferentialChange {
  id: string;
  timeMinute: number;
  type: DifferentialChangeType;
  diagnosisId?: string;
  detail: string;
  snapshot: Array<{ diagnosisId: string; rank: number; confidence: number }>;
}

export interface CompletedAction {
  actionId: string;
  startedAtMinute: number;
  completedAtMinute: number;
  safetyGateMet: boolean;
  /**
   * The result as the patient actually presented when the action completed
   * (variant chosen, live vitals filled in). Absent in saves made before
   * results became state-dependent; read it through `resultForAction`.
   */
  result?: CaseActionResult;
  /** The catalogue entry the student chose, if they chose one. */
  entryId?: string;
  /** Actions completed together share a step. Absent in older saves. */
  step?: number;
}

export interface HintUse {
  tier: 1 | 2 | 3;
  cost: number;
  text: string;
  usedAtMinute: number;
}

export interface ScoreBreakdown {
  base: number;
  time: number;
  unnecessaryTests: number;
  hints: number;
  harmfulActions: number;
  earlyKeyClue: number;
  diagnosis: number;
  treatment: number;
  total: number;
  maximum: number;
}

export interface GameState {
  version: 1;
  caseId: string;
  phase: GamePhase;
  status: GameStatus;
  outcome: CaseOutcome | null;
  outcomeReason: string;
  timeMinute: number;
  moneySpent: number;
  vitals: RuntimeVitals;
  patientExpression: PatientExpression;
  completedActions: CompletedAction[];
  appliedDeteriorationRuleIds: string[];
  triggeredEventIds: string[];
  discoveredEvidence: EvidenceRecord[];
  differential: DifferentialEntry[];
  differentialHistory: DifferentialChange[];
  hintsUsed: HintUse[];
  harmfulActionIds: string[];
  unnecessaryActionIds: string[];
  latestActionId: string | null;
  committedDiagnosisId: string | null;
  committedTreatmentIds: string[];
  timeline: TimelineEvent[];
  score: ScoreBreakdown;
  sequence: number;
}

export interface CommitSelection {
  diagnosisId: string;
  treatmentIds: string[];
}

export interface CommitReadiness {
  ready: boolean;
  hasInvestigation: boolean;
  hasDifferential: boolean;
}

export class CaseEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CaseEngineError";
  }
}

function assertCase(state: GameState, caseDefinition: MedicalCase): void {
  if (state.caseId !== caseDefinition.id) {
    throw new CaseEngineError("The game state belongs to a different case.");
  }
}

function assertActiveInvestigation(state: GameState): void {
  if (state.status !== "active" || state.phase !== "investigate") {
    throw new CaseEngineError("This action is only available during the investigation.");
  }
}

function eventWithId(sequence: number, event: Omit<TimelineEvent, "id">): TimelineEvent {
  return { ...event, id: `event_${sequence}` };
}

function determineExpression(
  caseDefinition: MedicalCase,
  state: Pick<GameState, "outcome" | "vitals">,
): PatientExpression {
  if (state.outcome === "patient_lost") return "drowsy";
  if (state.outcome === "diagnosed") return "relieved";
  if (state.vitals.spo2 <= 88 || state.vitals.rr >= 30) return "struggling_to_breathe";
  if (state.vitals.systolicBp <= 90) return "drowsy";
  if (state.vitals.hr >= 125) return "anxious";
  return caseDefinition.patient.initialExpression;
}

function completedIds(state: GameState): Set<string> {
  return new Set(
    state.completedActions.flatMap(({ actionId, entryId }) =>
      entryId ? [actionId, entryId] : [actionId],
    ),
  );
}

function momentOf(state: GameState, completed: ReadonlySet<string>): PatientMoment {
  return {
    vitals: state.vitals,
    appliedDeteriorationRuleIds: state.appliedDeteriorationRuleIds,
    completed,
  };
}

function safetyGateMet(action: CaseAction, completed: ReadonlySet<string>): boolean {
  const gate = action.safeWhen;
  if (!gate) return true;

  const allSatisfied = (gate.allActionIds ?? []).every((id) => completed.has(id));
  const hasAlternativeGate =
    Boolean(gate.anyActionIds?.length) || Boolean(gate.supportingActionThreshold);
  const anySatisfied = (gate.anyActionIds ?? []).some((id) => completed.has(id));
  const threshold = gate.supportingActionThreshold;
  const thresholdSatisfied = threshold
    ? threshold.actionIds.filter((id) => completed.has(id)).length >= threshold.minimumCompleted
    : false;

  return allSatisfied && (!hasAlternativeGate || anySatisfied || thresholdSatisfied);
}

/**
 * The result the student saw for a completed action. Saves made before
 * results were stored fall back to the base result read at the current vitals,
 * so templates never surface as raw `{hr}` tokens.
 */
export function resultForAction(state: GameState, action: CaseAction): CaseActionResult {
  return (
    state.completedActions.find((entry) => entry.actionId === action.id)?.result ??
    finaliseResult(action.result, state.vitals)
  );
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function normaliseScore(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

export function calculateScore(state: GameState, caseDefinition: MedicalCase): ScoreBreakdown {
  assertCase(state, caseDefinition);
  const { scoring } = caseDefinition;
  const time = normaliseScore(
    Math.max(0, state.timeMinute - scoring.perMinutePenaltyAfter) * scoring.perMinutePenalty,
  );
  const unnecessaryTests = normaliseScore(
    state.unnecessaryActionIds.length * scoring.perUnnecessaryTest,
  );
  const hints = normaliseScore(-state.hintsUsed.reduce((sum, hint) => sum + hint.cost, 0));
  const harmfulActions = normaliseScore(state.harmfulActionIds.length * scoring.perHarmfulAction);
  const earlyKeyClue = state.discoveredEvidence.some(
    (evidence) =>
      evidence.isKeyClue && evidence.discoveredAtMinute <= scoring.earlyClueCutoffMinute,
  )
    ? scoring.bonusKeyClueFoundEarly
    : 0;
  const diagnosis =
    state.committedDiagnosisId && state.committedDiagnosisId !== caseDefinition.solution.diagnosisId
      ? scoring.incorrectDiagnosisPenalty
      : 0;
  const selectedTreatments = new Set([
    ...state.completedActions.map((entry) => entry.actionId),
    ...state.committedTreatmentIds,
  ]);
  const missedTreatmentCount = state.committedDiagnosisId
    ? caseDefinition.solution.keyTreatment.filter((id) => !selectedTreatments.has(id)).length
    : 0;
  const treatment = normaliseScore(missedTreatmentCount * scoring.perMissedKeyTreatment);
  const maximum = scoring.base + scoring.bonusKeyClueFoundEarly;
  const total = clamp(
    scoring.base +
      time +
      unnecessaryTests +
      hints +
      harmfulActions +
      earlyKeyClue +
      diagnosis +
      treatment,
    0,
    maximum,
  );

  return {
    base: scoring.base,
    time,
    unnecessaryTests,
    hints,
    harmfulActions,
    earlyKeyClue,
    diagnosis,
    treatment,
    total,
    maximum,
  };
}

function withDerivedState(state: GameState, caseDefinition: MedicalCase): GameState {
  const patientExpression = determineExpression(caseDefinition, state);
  const next = { ...state, patientExpression };
  return { ...next, score: calculateScore(next, caseDefinition) };
}

export function createInitialState(caseDefinition: MedicalCase): GameState {
  const firstVitals = caseDefinition.vitalsTimeline[0];
  if (!firstVitals) throw new CaseEngineError("A case needs initial vital signs.");
  const initial: GameState = {
    version: 1,
    caseId: caseDefinition.id,
    phase: "hook",
    status: "active",
    outcome: null,
    outcomeReason: "",
    timeMinute: firstVitals.tMinute,
    moneySpent: 0,
    vitals: arrivalVitals(caseDefinition),
    patientExpression: caseDefinition.patient.initialExpression,
    completedActions: [],
    appliedDeteriorationRuleIds: [],
    triggeredEventIds: [],
    discoveredEvidence: [],
    differential: [],
    differentialHistory: [],
    hintsUsed: [],
    harmfulActionIds: [],
    unnecessaryActionIds: [],
    latestActionId: null,
    committedDiagnosisId: null,
    committedTreatmentIds: [],
    timeline: [
      eventWithId(1, {
        timeMinute: firstVitals.tMinute,
        type: "hook",
        title: caseDefinition.setting,
        detail: caseDefinition.intro,
      }),
    ],
    score: {
      base: caseDefinition.scoring.base,
      time: 0,
      unnecessaryTests: 0,
      hints: 0,
      harmfulActions: 0,
      earlyKeyClue: 0,
      diagnosis: 0,
      treatment: 0,
      total: caseDefinition.scoring.base,
      maximum: caseDefinition.scoring.base + caseDefinition.scoring.bonusKeyClueFoundEarly,
    },
    sequence: 1,
  };
  return withDerivedState(initial, caseDefinition);
}

export function beginCase(state: GameState, caseDefinition: MedicalCase): GameState {
  assertCase(state, caseDefinition);
  if (state.phase !== "hook" || state.status !== "active") {
    throw new CaseEngineError("The case has already started.");
  }
  const sequence = state.sequence + 1;
  return withDerivedState(
    {
      ...state,
      phase: "investigate",
      sequence,
      timeline: [
        ...state.timeline,
        eventWithId(sequence, {
          timeMinute: state.timeMinute,
          type: "case_started",
          title: "What's your first move?",
          detail: "The case clock is running.",
        }),
      ],
    },
    caseDefinition,
  );
}

interface TimeAdvanceResult {
  state: GameState;
  interrupted: boolean;
}

function advanceTimeInternal(
  state: GameState,
  caseDefinition: MedicalCase,
  targetMinute: number,
  completing: ReadonlySet<string> = new Set(),
): TimeAdvanceResult {
  if (targetMinute < state.timeMinute) {
    throw new CaseEngineError("Case time cannot move backwards.");
  }

  const completed = completedIds(state);
  const alreadyApplied = new Set(state.appliedDeteriorationRuleIds);
  const dueRules = caseDefinition.deteriorationRules
    .filter((rule) => {
      if (alreadyApplied.has(rule.id) || completed.has(rule.action)) return false;
      if (rule.ifNotDoneBy > targetMinute) return false;
      return !(completing.has(rule.action) && targetMinute <= rule.ifNotDoneBy);
    })
    .sort((a, b) => a.ifNotDoneBy - b.ifNotDoneBy);

  const lossCandidates = caseDefinition.deteriorationRules
    .filter((rule) => {
      if (rule.lossAtMinute === undefined || rule.lossAtMinute > targetMinute) return false;
      if (completed.has(rule.action)) return false;
      return !(completing.has(rule.action) && targetMinute <= rule.lossAtMinute);
    })
    .sort((a, b) => (a.lossAtMinute ?? Infinity) - (b.lossAtMinute ?? Infinity));
  const firstLoss = lossCandidates[0];
  const lossMinute = firstLoss?.lossAtMinute;

  let vitals = state.vitals;
  let sequence = state.sequence;
  const timeline = [...state.timeline];
  const appliedDeteriorationRuleIds = [...state.appliedDeteriorationRuleIds];
  const triggeredEventIds = [...state.triggeredEventIds];

  for (const rule of dueRules) {
    if (lossMinute !== undefined && rule.ifNotDoneBy > lossMinute) continue;
    vitals = applyVitalsDelta(vitals, rule.effect);
    appliedDeteriorationRuleIds.push(rule.id);
    if (rule.triggersEvent) triggeredEventIds.push(rule.triggersEvent);
    sequence += 1;
    timeline.push(
      eventWithId(sequence, {
        timeMinute: rule.ifNotDoneBy,
        type: "deterioration",
        title: rule.source === "monitor" ? "Monitor alert" : `${rule.source} alert`,
        detail: rule.alertLine,
        actionId: rule.action,
        ...(rule.triggersEvent ? { eventKey: rule.triggersEvent } : {}),
      }),
    );
  }

  if (firstLoss && lossMinute !== undefined) {
    sequence += 1;
    const lostState: GameState = {
      ...state,
      phase: "debrief",
      status: "complete",
      outcome: "patient_lost",
      outcomeReason: `The critical action “${
        caseDefinition.actions.find((action) => action.id === firstLoss.action)?.label ??
        firstLoss.action
      }” was not completed in time.`,
      timeMinute: lossMinute,
      vitals,
      appliedDeteriorationRuleIds: unique(appliedDeteriorationRuleIds),
      triggeredEventIds: unique(triggeredEventIds),
      sequence,
      timeline: [
        ...timeline,
        eventWithId(sequence, {
          timeMinute: lossMinute,
          type: "outcome",
          title: "Patient lost",
          detail:
            "The patient deteriorated to cardiovascular collapse before treatment was completed.",
          actionId: firstLoss.action,
        }),
      ],
    };
    return { state: withDerivedState(lostState, caseDefinition), interrupted: true };
  }

  return {
    state: withDerivedState(
      {
        ...state,
        timeMinute: targetMinute,
        vitals,
        appliedDeteriorationRuleIds: unique(appliedDeteriorationRuleIds),
        triggeredEventIds: unique(triggeredEventIds),
        sequence,
        timeline,
      },
      caseDefinition,
    ),
    interrupted: false,
  };
}

export function elapseTime(
  state: GameState,
  caseDefinition: MedicalCase,
  minutes: number,
  reason = "Clinical delay",
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new CaseEngineError("Elapsed time must be a positive number of minutes.");
  }
  const advanced = advanceTimeInternal(state, caseDefinition, state.timeMinute + minutes);
  if (advanced.interrupted) return advanced.state;
  const sequence = advanced.state.sequence + 1;
  return withDerivedState(
    {
      ...advanced.state,
      sequence,
      timeline: [
        ...advanced.state.timeline,
        eventWithId(sequence, {
          timeMinute: advanced.state.timeMinute,
          type: "warning",
          title: reason,
          detail: `${minutes} case minute${minutes === 1 ? "" : "s"} elapsed without a clinical action.`,
        }),
      ],
    },
    caseDefinition,
  );
}

/** One choice being carried out, with every case action behind it. */
interface StepItem {
  label: string;
  entryId?: string;
  actions: CaseAction[];
}

/**
 * Carry out one or more choices that start and finish together: time passes
 * once, then each result is read from the patient as they are at the end.
 */
function completeTogether(
  state: GameState,
  caseDefinition: MedicalCase,
  items: readonly StepItem[],
  { minutes, cost }: { minutes: number; cost: number },
): GameState {
  const startedAtMinute = state.timeMinute;
  const completedAtMinute = startedAtMinute + minutes;
  const completedBefore = completedIds(state);
  const actions = items.flatMap((item) => item.actions);
  const completing = new Set(
    items.flatMap((item) => [
      ...item.actions.map((action) => action.id),
      ...(item.entryId ? [item.entryId] : []),
    ]),
  );
  const advanced = advanceTimeInternal(state, caseDefinition, completedAtMinute, completing);
  if (advanced.interrupted) {
    const sequence = advanced.state.sequence + 1;
    const [first] = items;
    const interrupted =
      items.length === 1 && first ? `${first.label} was interrupted` : "Tests were interrupted";
    return withDerivedState(
      {
        ...advanced.state,
        moneySpent: advanced.state.moneySpent + cost,
        sequence,
        timeline: [
          ...advanced.state.timeline,
          eventWithId(sequence, {
            timeMinute: advanced.state.timeMinute,
            type: "warning",
            title: interrupted,
            detail: "The patient crashed before this action could be completed.",
            ...(actions[0] ? { actionId: actions[0].id } : {}),
            ...(first?.entryId ? { entryId: first.entryId } : {}),
          }),
        ],
      },
      caseDefinition,
    );
  }

  let { sequence, vitals } = advanced.state;
  const timeline = [...advanced.state.timeline];
  const addEvent = (event: Omit<TimelineEvent, "id" | "timeMinute">) => {
    sequence += 1;
    timeline.push(eventWithId(sequence, { timeMinute: completedAtMinute, ...event }));
  };
  const step = Math.max(0, ...state.completedActions.map((entry) => entry.step ?? 0)) + 1;
  const moment = momentOf(advanced.state, completedBefore);
  const completedActions = [...advanced.state.completedActions];
  const discoveredEvidence = [...advanced.state.discoveredEvidence];
  const triggeredEventIds = [...advanced.state.triggeredEventIds];
  const harmfulActionIds = [...advanced.state.harmfulActionIds];
  const unnecessaryActionIds = [...advanced.state.unnecessaryActionIds];
  let fatal: { action: CaseAction; result: CaseActionResult } | null = null;

  for (const item of items) {
    const entryId = item.entryId ? { entryId: item.entryId } : {};
    const outcomes = item.actions.map((action) => {
      const gateMet = safetyGateMet(action, completedBefore);
      const entry = action.id === action.entry ? catalogueEntry(action.id) : undefined;
      if (entry) {
        // The case says nothing here: read the result from the patient's state.
        if (
          entry.kind === "investigation" &&
          appliesToPatient(entry, caseDefinition.patient) &&
          isLowValueTest(entry, caseDefinition)
        ) {
          unnecessaryActionIds.push(entry.id);
        }
        return {
          action,
          gateMet,
          result: resolveEntry(entry, caseDefinition, { ...moment, vitals }),
        };
      }
      // The response reflects the patient as they are now, not as authored at
      // minute 0: pick the matching variant, apply its effect, then read the
      // vitals into the text (so "saturation rises to {spo2}%" is the new value).
      const selected = selectVariant(action, { ...moment, vitals });
      if (selected.vitalsEffect) vitals = applyVitalsDelta(vitals, selected.vitalsEffect);
      if (action.isUnnecessary) unnecessaryActionIds.push(action.id);
      const written = finaliseResult(selected.result, vitals);
      const result = completeLabs(written, action.entry, caseDefinition, { ...moment, vitals });
      return { action, gateMet, result };
    });

    const [first] = outcomes;
    if (!first) continue;
    const eventKey = outcomes.find(({ action }) => action.triggersEvent)?.action.triggersEvent;
    const clue = outcomes.find(({ action }) => action.isKeyClue) ?? first;
    addEvent({
      type: "action",
      title: item.label,
      detail: outcomes.map(({ result }) => result.content).join(" "),
      actionId: first.action.id,
      ...entryId,
      clueTier: clue.action.clueTier,
      isKeyClue: clue.action.isKeyClue ?? false,
      ...(eventKey ? { eventKey } : {}),
    });

    for (const { action, gateMet, result } of outcomes) {
      completedActions.push({
        actionId: action.id,
        startedAtMinute,
        completedAtMinute,
        safetyGateMet: gateMet,
        result,
        ...entryId,
        step,
      });
      if (action.triggersEvent) triggeredEventIds.push(action.triggersEvent);
      if (action.harmful || (action.penalizeWhenUnsafe && !gateMet)) {
        harmfulActionIds.push(action.id);
      }
      if (action.immediateFailure) fatal = { action, result };
      if (action.safeWhen && !gateMet) {
        addEvent({
          type: "warning",
          title: "Safety condition not met",
          detail: action.safeWhen.explanation,
          actionId: action.id,
        });
      }
      if (isEvidence(action, result)) {
        discoveredEvidence.push({
          actionId: action.id,
          label: action.label,
          result: resultText(result),
          discoveredAtMinute: completedAtMinute,
          clueTier: action.clueTier,
          isKeyClue: action.isKeyClue ?? false,
          supports: [...action.supports],
          against: [...action.against],
        });
      }
      if (action.clueTier !== "none") {
        addEvent({
          type: "clue",
          title: action.isKeyClue ? "Key clue discovered" : "Evidence discovered",
          detail: result.content,
          actionId: action.id,
          clueTier: action.clueTier,
          isKeyClue: action.isKeyClue ?? false,
        });
      }
    }
  }

  const next: GameState = {
    ...advanced.state,
    moneySpent: advanced.state.moneySpent + cost,
    vitals,
    completedActions,
    discoveredEvidence,
    triggeredEventIds: unique(triggeredEventIds),
    harmfulActionIds: unique(harmfulActionIds),
    unnecessaryActionIds: unique(unnecessaryActionIds),
    latestActionId: actions.at(-1)?.id ?? advanced.state.latestActionId,
    sequence,
    timeline,
  };
  if (!fatal) return withDerivedState(next, caseDefinition);

  addEvent({
    type: "outcome",
    title: "Patient lost",
    detail: fatal.result.content,
    actionId: fatal.action.id,
  });
  return withDerivedState(
    {
      ...next,
      phase: "debrief",
      status: "complete",
      outcome: "patient_lost",
      outcomeReason: fatal.result.content,
      sequence,
      timeline,
    },
    caseDefinition,
  );
}

/**
 * Whether a result joins the evidence list. Every history, examination and test
 * finding does, important or not: listing only the ones that matter would give
 * the answer away. A treatment counts only when the case says it is a clue.
 */
function isEvidence(action: CaseAction, result: CaseActionResult): boolean {
  if (action.category === "treat") return action.clueTier !== "none";
  return !result.findings?.length || knownFindings(result).length > 0;
}

/** Carry out one of the case's own actions: a treatment, or any action by id. */
export function applyAction(
  state: GameState,
  caseDefinition: MedicalCase,
  actionId: string,
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  const action = caseDefinition.actions.find((candidate) => candidate.id === actionId);
  if (!action) throw new CaseEngineError(`Unknown action: ${actionId}`);
  if (state.completedActions.some((entry) => entry.actionId === actionId)) {
    throw new CaseEngineError("An action cannot be completed twice.");
  }
  return completeTogether(state, caseDefinition, [{ label: action.label, actions: [action] }], {
    minutes: action.timeCostMin,
    cost: action.moneyCost,
  });
}

/** Marks the timeline event for tests held back when the patient changed. */
export const TESTS_HELD_TITLE = "Remaining tests on hold";

export interface WorkbenchRun {
  state: GameState;
  /** Choices still to do, because the patient changed before their turn. */
  heldIds: string[];
}

/** What a workbench choice carries out: the case's own actions, or the entry itself. */
function stepItem(
  caseDefinition: MedicalCase,
  itemId: string,
  completed: ReadonlySet<string>,
): StepItem | null {
  const item = workbenchItem(caseDefinition, itemId);
  if (!item) throw new CaseEngineError(`Unknown choice: ${itemId}`);
  const written = item.entry ? entryActions(caseDefinition, itemId) : [];
  const action = actionIndex(caseDefinition).get(itemId);
  const actions = (written.length > 0 ? written : action ? [action] : []).filter(
    (candidate) => !completed.has(candidate.id),
  );
  if (completed.has(itemId) || actions.length === 0) return null;
  return {
    label: item.name,
    actions: [...actions],
    ...(item.entry ? { entryId: itemId } : {}),
  };
}

/**
 * Carry out workbench choices in the order `planSteps` gives. If the patient
 * deteriorates partway, everything not yet started is held so the student can
 * respond, instead of the rest of the order running on without them.
 */
export function performItems(
  state: GameState,
  caseDefinition: MedicalCase,
  itemIds: readonly string[],
): WorkbenchRun {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  const steps = planSteps(
    caseDefinition,
    itemIds.filter((id) => stepItem(caseDefinition, id, completedIds(state)) !== null),
  );
  if (steps.length === 0) throw new CaseEngineError("An action cannot be completed twice.");

  let current = state;
  for (const [index, step] of steps.entries()) {
    const completed = completedIds(current);
    const items = step.itemIds.flatMap((id) => stepItem(caseDefinition, id, completed) ?? []);
    const fired = current.appliedDeteriorationRuleIds.length;
    current = completeTogether(current, caseDefinition, items, step);
    if (current.status !== "active") return { state: current, heldIds: [] };

    const heldIds = steps.slice(index + 1).flatMap((later) => later.itemIds);
    if (heldIds.length > 0 && current.appliedDeteriorationRuleIds.length > fired) {
      const sequence = current.sequence + 1;
      return {
        heldIds,
        state: {
          ...current,
          sequence,
          timeline: [
            ...current.timeline,
            eventWithId(sequence, {
              timeMinute: current.timeMinute,
              type: "warning",
              title: TESTS_HELD_TITLE,
              detail: `The patient changed before ${heldIds.length === 1 ? "1 test" : `${heldIds.length} tests`} could start.`,
            }),
          ],
        },
      };
    }
  }
  return { state: current, heldIds: [] };
}

/** One step of an encounter, replayed: the patient before it and after it. */
export interface ReplayedStep {
  completed: CompletedAction[];
  actions: CaseAction[];
  before: GameState;
  after: GameState;
}

/**
 * Run a saved encounter again, step by step, at the times it recorded. Only
 * actions move time and vitals, so this gives the patient's state after each
 * one. Null when the encounter no longer fits this version of the case.
 */
export function replayEncounter(
  state: GameState,
  caseDefinition: MedicalCase,
): { start: GameState; steps: ReplayedStep[] } | null {
  const start = createInitialState(caseDefinition);
  const steps: ReplayedStep[] = [];
  if (state.completedActions.length === 0) return { start, steps };
  const index = actionIndex(caseDefinition);
  const groups: CompletedAction[][] = [];
  for (const entry of state.completedActions) {
    const group = groups.at(-1);
    if (group && entry.step !== undefined && group[0]?.step === entry.step) group.push(entry);
    else groups.push([entry]);
  }
  try {
    let current = beginCase(start, caseDefinition);
    for (const completed of groups) {
      const actions = completed.map((entry) => {
        const action = index.get(entry.actionId);
        if (!action) throw new CaseEngineError(`Unknown action: ${entry.actionId}`);
        return action;
      });
      const [first] = completed;
      if (!first) continue;
      const before = current;
      current = completeTogether(
        current,
        caseDefinition,
        actions.map((action) => ({ label: action.label, actions: [action] })),
        { minutes: first.completedAtMinute - first.startedAtMinute, cost: 0 },
      );
      steps.push({ completed, actions, before, after: current });
      if (current.status !== "active") break;
    }
  } catch {
    return null;
  }
  return { start, steps };
}

function differentialSnapshot(
  differential: readonly DifferentialEntry[],
): Array<{ diagnosisId: string; rank: number; confidence: number }> {
  return differential
    .map(({ diagnosisId, rank, confidence }) => ({ diagnosisId, rank, confidence }))
    .sort((a, b) => a.rank - b.rank);
}

function finishDifferentialChange(
  state: GameState,
  caseDefinition: MedicalCase,
  differential: DifferentialEntry[],
  change: Omit<DifferentialChange, "id" | "timeMinute" | "snapshot">,
): GameState {
  let sequence = state.sequence + 1;
  const historyEntry: DifferentialChange = {
    ...change,
    id: `differential_${sequence}`,
    timeMinute: state.timeMinute,
    snapshot: differentialSnapshot(differential),
  };
  sequence += 1;
  return withDerivedState(
    {
      ...state,
      differential,
      differentialHistory: [...state.differentialHistory, historyEntry],
      sequence,
      timeline: [
        ...state.timeline,
        eventWithId(sequence, {
          timeMinute: state.timeMinute,
          type: "differential",
          title: "Differential updated",
          detail: change.detail,
          ...(change.diagnosisId ? { diagnosisId: change.diagnosisId } : {}),
        }),
      ],
    },
    caseDefinition,
  );
}

function assertDiagnosis(caseDefinition: MedicalCase, diagnosisId: string): void {
  if (!caseDefinition.differential.some((diagnosis) => diagnosis.id === diagnosisId)) {
    throw new CaseEngineError(`Unknown diagnosis: ${diagnosisId}`);
  }
}

export function addToDifferential(
  state: GameState,
  caseDefinition: MedicalCase,
  diagnosisId: string,
  confidence = 50,
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  assertDiagnosis(caseDefinition, diagnosisId);
  if (state.differential.some((entry) => entry.diagnosisId === diagnosisId)) {
    throw new CaseEngineError("That diagnosis is already on the differential board.");
  }
  const diagnosis = caseDefinition.differential.find((entry) => entry.id === diagnosisId);
  const differential = [
    ...state.differential,
    {
      diagnosisId,
      rank: state.differential.length + 1,
      confidence: Math.round(clamp(confidence, 0, 100)),
      evidenceTags: [],
    },
  ];
  return finishDifferentialChange(state, caseDefinition, differential, {
    type: "add",
    diagnosisId,
    detail: `${diagnosis?.label ?? diagnosisId} was added.`,
  });
}

export function removeFromDifferential(
  state: GameState,
  caseDefinition: MedicalCase,
  diagnosisId: string,
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  if (!state.differential.some((entry) => entry.diagnosisId === diagnosisId)) {
    throw new CaseEngineError("That diagnosis is not on the differential board.");
  }
  const differential = state.differential
    .filter((entry) => entry.diagnosisId !== diagnosisId)
    .sort((a, b) => a.rank - b.rank)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
  return finishDifferentialChange(state, caseDefinition, differential, {
    type: "remove",
    diagnosisId,
    detail: `${diagnosisId} was removed.`,
  });
}

export function rankDifferential(
  state: GameState,
  caseDefinition: MedicalCase,
  rankedDiagnosisIds: string[],
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  const current = state.differential.map((entry) => entry.diagnosisId).sort();
  const proposed = unique(rankedDiagnosisIds).sort();
  if (
    current.length !== proposed.length ||
    current.some((diagnosisId, index) => diagnosisId !== proposed[index])
  ) {
    throw new CaseEngineError("A ranking must include every board diagnosis exactly once.");
  }
  const byId = new Map(state.differential.map((entry) => [entry.diagnosisId, entry]));
  const differential = rankedDiagnosisIds.map((diagnosisId, index) => ({
    ...byId.get(diagnosisId)!,
    rank: index + 1,
  }));
  return finishDifferentialChange(state, caseDefinition, differential, {
    type: "rank",
    detail: "The differential was re-ranked.",
  });
}

export function setDifferentialConfidence(
  state: GameState,
  caseDefinition: MedicalCase,
  diagnosisId: string,
  confidence: number,
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  if (!state.differential.some((entry) => entry.diagnosisId === diagnosisId)) {
    throw new CaseEngineError("That diagnosis is not on the differential board.");
  }
  const nextConfidence = Math.round(clamp(confidence, 0, 100));
  const differential = state.differential.map((entry) =>
    entry.diagnosisId === diagnosisId ? { ...entry, confidence: nextConfidence } : entry,
  );
  return finishDifferentialChange(state, caseDefinition, differential, {
    type: "confidence",
    diagnosisId,
    detail: `${diagnosisId} confidence changed to ${nextConfidence}%.`,
  });
}

export function tagEvidence(
  state: GameState,
  caseDefinition: MedicalCase,
  diagnosisId: string,
  evidenceActionId: string,
  relationship: EvidenceRelationship,
): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  if (!state.discoveredEvidence.some((evidence) => evidence.actionId === evidenceActionId)) {
    throw new CaseEngineError("Only discovered evidence can be tagged.");
  }
  if (!state.differential.some((entry) => entry.diagnosisId === diagnosisId)) {
    throw new CaseEngineError("That diagnosis is not on the differential board.");
  }
  const differential = state.differential.map((entry) => {
    if (entry.diagnosisId !== diagnosisId) return entry;
    const tags = entry.evidenceTags.filter((tag) => tag.evidenceActionId !== evidenceActionId);
    return {
      ...entry,
      evidenceTags: [...tags, { evidenceActionId, relationship, taggedAtMinute: state.timeMinute }],
    };
  });
  return finishDifferentialChange(state, caseDefinition, differential, {
    type: "tag",
    diagnosisId,
    detail: `${evidenceActionId} was tagged as ${relationship} ${diagnosisId}.`,
  });
}

export function requestNextHint(state: GameState, caseDefinition: MedicalCase): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  const hint = caseDefinition.hints[state.hintsUsed.length];
  if (!hint) throw new CaseEngineError("All hints have already been used.");
  const sequence = state.sequence + 1;
  return withDerivedState(
    {
      ...state,
      hintsUsed: [...state.hintsUsed, { ...hint, usedAtMinute: state.timeMinute }],
      sequence,
      timeline: [
        ...state.timeline,
        eventWithId(sequence, {
          timeMinute: state.timeMinute,
          type: "hint",
          title: `${DR_AMBROSE.name} hint ${hint.tier}`,
          detail: hint.text,
        }),
      ],
    },
    caseDefinition,
  );
}

export function getCommitReadiness(state: GameState, caseDefinition: MedicalCase): CommitReadiness {
  assertCase(state, caseDefinition);
  const actionById = actionIndex(caseDefinition);
  const hasInvestigation = state.completedActions.some(
    (entry) => actionById.get(entry.actionId)?.category === "test",
  );
  const hasDifferential = state.differential.length > 0;
  return { ready: hasInvestigation && hasDifferential, hasInvestigation, hasDifferential };
}

export function openCommit(state: GameState, caseDefinition: MedicalCase): GameState {
  assertCase(state, caseDefinition);
  assertActiveInvestigation(state);
  return withDerivedState({ ...state, phase: "commit" }, caseDefinition);
}

export function cancelCommit(state: GameState, caseDefinition: MedicalCase): GameState {
  assertCase(state, caseDefinition);
  if (state.status !== "active" || state.phase !== "commit") {
    throw new CaseEngineError("There is no open commitment to cancel.");
  }
  return withDerivedState({ ...state, phase: "investigate" }, caseDefinition);
}

export function commitCase(
  state: GameState,
  caseDefinition: MedicalCase,
  selection: CommitSelection,
): GameState {
  assertCase(state, caseDefinition);
  if (state.status !== "active" || state.phase !== "commit") {
    throw new CaseEngineError("Open the commitment step before submitting a diagnosis.");
  }
  assertDiagnosis(caseDefinition, selection.diagnosisId);
  const actionById = new Map(caseDefinition.actions.map((action) => [action.id, action]));
  const treatmentIds = unique(selection.treatmentIds);
  for (const treatmentId of treatmentIds) {
    const action = actionById.get(treatmentId);
    if (!action || action.category !== "treat") {
      throw new CaseEngineError(`Unknown treatment plan action: ${treatmentId}`);
    }
  }

  // A plan item is harmful if it always is, or if it is only safe in a
  // context (e.g. vasodilator after beta-blockade) that neither the encounter
  // nor the rest of the plan provides. Treatments already given were judged
  // when they were applied.
  const completed = completedIds(state);
  const planContext = new Set([...completed, ...treatmentIds]);
  const selectedHarmful = treatmentIds.filter((id) => {
    const action = actionById.get(id);
    if (!action) return false;
    if (action.harmful) return true;
    return Boolean(
      action.penalizeWhenUnsafe && !completed.has(id) && !safetyGateMet(action, planContext),
    );
  });
  const selectedImmediateFailure = selectedHarmful.find(
    (id) => actionById.get(id)?.immediateFailure,
  );
  const correctDiagnosis = selection.diagnosisId === caseDefinition.solution.diagnosisId;
  const outcome: CaseOutcome = selectedImmediateFailure
    ? "patient_lost"
    : correctDiagnosis
      ? "diagnosed"
      : "missed";
  const committedDiagnosis = caseDefinition.differential.find(
    (diagnosis) => diagnosis.id === selection.diagnosisId,
  );
  const outcomeReason = selectedImmediateFailure
    ? interpolateVitals(
        actionById.get(selectedImmediateFailure)?.result.content ??
          "A harmful plan caused a crash.",
        state.vitals,
      )
    : correctDiagnosis
      ? `You committed to ${committedDiagnosis?.label ?? selection.diagnosisId}.`
      : `You committed to ${committedDiagnosis?.label ?? selection.diagnosisId}; the diagnosis was ${caseDefinition.solution.diagnosis}.`;

  let sequence = state.sequence + 1;
  const timeline = [
    ...state.timeline,
    eventWithId(sequence, {
      timeMinute: state.timeMinute,
      type: "commit" as const,
      title: `Committed: ${committedDiagnosis?.label ?? selection.diagnosisId}`,
      detail: `${treatmentIds.length} treatment action${treatmentIds.length === 1 ? "" : "s"} selected.`,
      diagnosisId: selection.diagnosisId,
    }),
  ];
  sequence += 1;
  timeline.push(
    eventWithId(sequence, {
      timeMinute: state.timeMinute,
      type: "outcome",
      title:
        outcome === "diagnosed"
          ? "Diagnosis made"
          : outcome === "missed"
            ? "Diagnosis missed"
            : "Patient lost",
      detail: outcomeReason,
      diagnosisId: selection.diagnosisId,
    }),
  );

  return withDerivedState(
    {
      ...state,
      phase: "debrief",
      status: "complete",
      outcome,
      outcomeReason,
      committedDiagnosisId: selection.diagnosisId,
      committedTreatmentIds: treatmentIds,
      harmfulActionIds: unique([...state.harmfulActionIds, ...selectedHarmful]),
      sequence,
      timeline,
    },
    caseDefinition,
  );
}

export function formatCaseClock(minutes: number): string {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  return `${String(Math.floor(safeMinutes / 60)).padStart(2, "0")}:${String(
    safeMinutes % 60,
  ).padStart(2, "0")}`;
}
