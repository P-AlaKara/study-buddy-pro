import { EXAM_SYSTEMS, type WorkbenchKind } from "./catalogue/index.js";
import {
  CaseEngineError,
  replayEncounter,
  type CaseOutcome,
  type CompletedAction,
  type DifferentialChange,
  type EvidenceRecord,
  type GameState,
  type ScoreBreakdown,
  type TimelineEvent,
} from "./engine.js";
import {
  applyVitalsDelta,
  arrivalVitals,
  finaliseResult,
  resultText,
  type RuntimeVitals,
} from "./live-results.js";
import type { CaseAction, MedicalCase } from "./schema.js";
import { actionIndex, workbenchItem } from "./workbench.js";

/*
 * What the debrief says about a finished encounter: what the student looked
 * for and found, what they missed and where it was, how useful each test was,
 * and what their timing did to the patient.
 */

/** A history topic or examination the student chose. */
export interface ExploredItem {
  id: string;
  kind: WorkbenchKind;
  label: string;
  minute: number;
  /** What it showed. Empty when nothing was documented. */
  found: string;
  isKeyClue: boolean;
}

export interface MissedFinding {
  actionId: string;
  label: string;
  /** Where to find it, e.g. "Examinations · Limbs and vascular · Calves". */
  where: string;
  /** What it would have shown on arrival. */
  wouldShow: string;
}

/**
 * - key: gave a key clue
 * - useful: gave evidence for or against a diagnosis
 * - reasonable: a sensible step, whatever it showed
 * - low_yield: added nothing for this patient
 * - harmful: put the patient at risk
 */
export type TestVerdict = "key" | "useful" | "reasonable" | "low_yield" | "harmful";

export interface ReviewedTest {
  id: string;
  label: string;
  minute: number;
  minutes: number;
  cost: number;
  verdict: TestVerdict;
}

export interface VitalChange {
  vital: "HR" | "BP" | "RR" | "SpO₂" | "Temp";
  from: string;
  to: string;
  /** Whether it moved away from normal. */
  worse: boolean;
}

/** Something the student did, or did not do in time, that changed the patient. */
export interface Consequence {
  id: string;
  minute: number;
  kind: "deterioration" | "treatment";
  title: string;
  changes: VitalChange[];
}

export interface DebriefModel {
  outcome: CaseOutcome;
  outcomeReason: string;
  correctDiagnosis: string;
  committedDiagnosis: string | null;
  foundKeyClues: EvidenceRecord[];
  missedFindings: MissedFinding[];
  explored: ExploredItem[];
  tests: ReviewedTest[];
  consequences: Consequence[];
  harmfulActions: Array<{ actionId: string; label: string; explanation: string }>;
  whyNotTempting: string;
  teachingPoints: [string, string, string];
  score: ScoreBreakdown;
  timeline: TimelineEvent[];
  differentialHistory: DifferentialChange[];
  mockComparisonPercent: number;
}

const WORKBENCH_LABEL: Record<WorkbenchKind, string> = {
  history: "History",
  examination: "Examinations",
  investigation: "Investigations",
};

/** The path a student would take to a finding. */
function whereToFind(action: CaseAction, caseDefinition: MedicalCase): string {
  const item = workbenchItem(caseDefinition, action.entry ?? action.id);
  if (!item) return "";
  const { entry } = item;
  const system =
    entry?.kind === "examination"
      ? EXAM_SYSTEMS.find((candidate) => candidate.id === entry.system)?.label
      : undefined;
  return [WORKBENCH_LABEL[item.kind], system, item.label].filter(Boolean).join(" · ");
}

/** Completed actions grouped by the choice that produced them, in order. */
function choicesMade(state: GameState, caseDefinition: MedicalCase) {
  const index = actionIndex(caseDefinition);
  const choices = new Map<string, Array<{ completed: CompletedAction; action: CaseAction }>>();
  for (const completed of state.completedActions) {
    const action = index.get(completed.actionId);
    if (!action || action.category === "treat") continue;
    // Older saves name only the action; it still belongs to its entry.
    const id = completed.entryId ?? action.entry ?? action.id;
    choices.set(id, [...(choices.get(id) ?? []), { completed, action }]);
  }
  return [...choices].flatMap(([id, parts]) => {
    const item = workbenchItem(caseDefinition, id);
    const [first] = parts;
    if (!item || !first) return [];
    const applies = !parts.every(({ completed }) =>
      completed.result?.findings?.some((finding) => finding.status === "not_applicable"),
    );
    return applies ? [{ item, parts, minute: first.completed.completedAtMinute }] : [];
  });
}

function reviewAssessment(
  state: GameState,
  caseDefinition: MedicalCase,
): { explored: ExploredItem[]; tests: ReviewedTest[] } {
  const evidence = new Map(state.discoveredEvidence.map((record) => [record.actionId, record]));
  const explored: ExploredItem[] = [];
  const tests: ReviewedTest[] = [];
  for (const { item, parts, minute } of choicesMade(state, caseDefinition)) {
    const { id, kind, name: label } = item;
    const isKeyClue = parts.some(({ action }) => action.isKeyClue);
    if (kind !== "investigation") {
      const found = parts
        .flatMap(({ action }) => evidence.get(action.id)?.result ?? [])
        .join(kind === "history" ? "; " : " ");
      explored.push({ id, kind, label, minute, found, isKeyClue });
      continue;
    }
    const some = (ids: readonly string[]) => parts.some(({ action }) => ids.includes(action.id));
    const informative = parts.some(
      ({ action }) =>
        action.clueTier !== "none" &&
        action.clueTier !== "red_herring" &&
        action.supports.length + action.against.length > 0,
    );
    tests.push({
      id,
      label,
      minute,
      minutes: item.minutes,
      cost: item.cost,
      verdict: some(state.harmfulActionIds)
        ? "harmful"
        : some(state.unnecessaryActionIds)
          ? "low_yield"
          : isKeyClue
            ? "key"
            : informative
              ? "useful"
              : "reasonable",
    });
  }
  return { explored, tests };
}

const DISTANCE: Record<keyof RuntimeVitals, (value: number) => number> = {
  hr: (value) => Math.max(0, value - 90, 60 - value),
  systolicBp: (value) => Math.max(0, value - 130, 110 - value),
  diastolicBp: (value) => Math.max(0, value - 85, 60 - value),
  rr: (value) => Math.max(0, value - 20, 12 - value),
  spo2: (value) => Math.max(0, 96 - value),
  temp: (value) => Math.max(0, value - 37.5, 36 - value),
};

/** Every vital sign that moved, and whether it moved away from normal. */
function vitalChanges(from: RuntimeVitals, to: RuntimeVitals): VitalChange[] {
  const change = (
    vital: VitalChange["vital"],
    keys: Array<keyof RuntimeVitals>,
    show: (vitals: RuntimeVitals) => string,
  ): VitalChange[] =>
    keys.every((key) => from[key] === to[key])
      ? []
      : [
          {
            vital,
            from: show(from),
            to: show(to),
            worse:
              keys.reduce(
                (sum, key) => sum + DISTANCE[key](to[key]) - DISTANCE[key](from[key]),
                0,
              ) > 0,
          },
        ];
  return [
    ...change("HR", ["hr"], ({ hr }) => String(hr)),
    ...change(
      "BP",
      ["systolicBp", "diastolicBp"],
      ({ systolicBp, diastolicBp }) => `${systolicBp}/${diastolicBp}`,
    ),
    ...change("RR", ["rr"], ({ rr }) => String(rr)),
    ...change("SpO₂", ["spo2"], ({ spo2 }) => `${spo2}%`),
    ...change("Temp", ["temp"], ({ temp }) => `${temp.toFixed(1)}°C`),
  ];
}

/** Each deterioration and treatment, with what it did to the vital signs. */
function traceConsequences(state: GameState, caseDefinition: MedicalCase): Consequence[] {
  const replay = replayEncounter(state, caseDefinition);
  if (!replay) return [];
  const labels = actionIndex(caseDefinition);
  const consequences: Consequence[] = [];
  const deteriorate = (from: RuntimeVitals, ruleIds: readonly string[]): RuntimeVitals => {
    let vitals = from;
    for (const id of ruleIds) {
      const rule = caseDefinition.deteriorationRules.find((candidate) => candidate.id === id);
      if (!rule) continue;
      const next = applyVitalsDelta(vitals, rule.effect);
      const name = labels.get(rule.action)?.label ?? rule.action;
      consequences.push({
        id: `rule-${id}`,
        minute: rule.ifNotDoneBy,
        kind: "deterioration",
        title: `Not done by minute ${rule.ifNotDoneBy}: ${name}`,
        changes: vitalChanges(vitals, next),
      });
      vitals = next;
    }
    return vitals;
  };

  for (const { actions, before, after } of replay.steps) {
    const fired = after.appliedDeteriorationRuleIds.slice(
      before.appliedDeteriorationRuleIds.length,
    );
    const worse = deteriorate(before.vitals, fired);
    const [treatment] = actions;
    if (treatment?.category !== "treat") continue;
    const changes = vitalChanges(worse, after.vitals);
    if (changes.length === 0) continue;
    consequences.push({
      id: `action-${treatment.id}`,
      minute: after.timeMinute,
      kind: "treatment",
      title: treatment.label,
      changes,
    });
  }
  // What happened after the last completed action (an interrupted test, or waiting).
  const last = replay.steps.at(-1)?.after ?? replay.start;
  deteriorate(
    last.vitals,
    state.appliedDeteriorationRuleIds.slice(last.appliedDeteriorationRuleIds.length),
  );
  return consequences;
}

export function createDebrief(state: GameState, caseDefinition: MedicalCase): DebriefModel {
  if (state.caseId !== caseDefinition.id) {
    throw new CaseEngineError("The game state belongs to a different case.");
  }
  if (state.status !== "complete" || !state.outcome) {
    throw new CaseEngineError("The debrief is available only after the case ends.");
  }
  const foundKeyClues = state.discoveredEvidence.filter((evidence) => evidence.isKeyClue);
  const foundKeyIds = new Set(foundKeyClues.map((evidence) => evidence.actionId));
  const arrival = arrivalVitals(caseDefinition);
  const missedFindings = caseDefinition.actions
    .filter((action) => action.isKeyClue && !foundKeyIds.has(action.id))
    .map((action) => ({
      actionId: action.id,
      label: action.label,
      where: whereToFind(action, caseDefinition),
      wouldShow: resultText(finaliseResult(action.result, arrival)),
    }));
  const index = actionIndex(caseDefinition);
  const harmfulActions = state.harmfulActionIds.map((actionId) => {
    const action = index.get(actionId);
    return {
      actionId,
      label:
        (action && workbenchItem(caseDefinition, action.entry ?? "")?.name) ??
        action?.label ??
        actionId,
      explanation:
        caseDefinition.solution.harmfulActionDebrief[actionId] ??
        action?.safeWhen?.explanation ??
        "This action added avoidable risk.",
    };
  });
  const committedDiagnosis = caseDefinition.differential.find(
    (diagnosis) => diagnosis.id === state.committedDiagnosisId,
  );

  return {
    outcome: state.outcome,
    outcomeReason: state.outcomeReason,
    correctDiagnosis: caseDefinition.solution.diagnosis,
    committedDiagnosis: committedDiagnosis?.label ?? null,
    foundKeyClues,
    missedFindings,
    ...reviewAssessment(state, caseDefinition),
    consequences: traceConsequences(state, caseDefinition),
    harmfulActions,
    whyNotTempting: caseDefinition.solution.whyNotTempting,
    teachingPoints: caseDefinition.solution.teachingPoints,
    score: state.score,
    timeline: [...state.timeline].sort(
      (a, b) => a.timeMinute - b.timeMinute || Number(a.id.slice(6)) - Number(b.id.slice(6)),
    ),
    differentialHistory: state.differentialHistory.map((change) => ({
      ...change,
      snapshot: change.snapshot.map((entry) => ({ ...entry })),
    })),
    mockComparisonPercent: caseDefinition.mockComparisonPercent,
  };
}
