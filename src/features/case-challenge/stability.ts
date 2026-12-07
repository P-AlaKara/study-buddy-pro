import {
  applyAction,
  beginCase,
  createInitialState,
  type GameState,
  type RuntimeVitals,
} from "./engine.js";
import type { CaseAction, MedicalCase, VitalsDelta } from "./schema.js";

/**
 * Patient stability, derived from the engine's state. Pure and React-free like
 * the engine: the encounter UI reads it to colour the monitor and decide when
 * to prompt the student, and the tests pin it per case.
 *
 * Three layers, each one able to raise the level, never to lower it:
 *
 * 1. Each vital against fixed bands (amber = abnormal, red = dangerous).
 * 2. An aggregate early-warning score using the NEWS2 bands for heart rate,
 *    systolic pressure, respiratory rate, SpO₂ and temperature (consciousness
 *    and supplemental oxygen are not modelled). Several moderately abnormal
 *    readings together can make a patient critical with no single red value.
 * 3. The case's own deterioration model. A deterioration rule that has fired
 *    and whose problem has not been addressed means the patient is getting
 *    worse; if that rule can end the case, the patient is critical whatever the
 *    numbers say, and the abnormal vitals it is driving turn red. This is how a
 *    blood pressure of 214/118 reads as an emergency in an aortic dissection.
 *
 * Only rules that have already fired count: the student has seen their alert
 * in the timeline. Rules still pending stay hidden, so the alert never reveals
 * what the case expects before the patient shows it.
 */

export type StabilityLevel = "stable" | "concerning" | "critical";
export type VitalSeverity = "normal" | "warning" | "critical";
export type VitalDirection = "high" | "low";
/** The five readings on the bedside monitor (blood pressure is one tile). */
export type MonitorVital = "hr" | "bp" | "rr" | "spo2" | "temp";

export const MONITOR_VITALS: readonly MonitorVital[] = ["hr", "bp", "rr", "spo2", "temp"];

export interface VitalStatus {
  severity: VitalSeverity;
  /** Which side of normal the reading is on; null while it is normal. */
  direction: VitalDirection | null;
}

export interface StabilityAssessment {
  level: StabilityLevel;
  /** NEWS2-banded score over the five monitored vitals; higher is worse. */
  warningScore: number;
  vitals: Record<MonitorVital, VitalStatus>;
  /** Fired deterioration rules whose action has not been completed. */
  unresolvedRuleIds: string[];
  /** Whether one of those rules can end the case. */
  lifeThreatening: boolean;
}

const LEVEL_RANK: Record<StabilityLevel, number> = { stable: 0, concerning: 1, critical: 2 };

const NORMAL: VitalStatus = { severity: "normal", direction: null };

function status(severity: VitalSeverity, direction: VitalDirection): VitalStatus {
  return { severity, direction };
}

/**
 * Each vital on its own, with no case context. Amber starts where a NEWS2
 * band starts to score (or at the usual clinical cut-off); red is where the
 * reading is dangerous by itself.
 */
export function vitalStatus(vitals: RuntimeVitals): Record<MonitorVital, VitalStatus> {
  const { hr, systolicBp, diastolicBp, rr, spo2, temp } = vitals;
  return {
    hr:
      hr >= 130
        ? status("critical", "high")
        : hr <= 40
          ? status("critical", "low")
          : hr >= 111
            ? status("warning", "high")
            : hr <= 50
              ? status("warning", "low")
              : NORMAL,
    // Hypotension by systolic; severe hypertension by either number.
    bp:
      systolicBp <= 90
        ? status("critical", "low")
        : systolicBp >= 220 || diastolicBp >= 120
          ? status("critical", "high")
          : systolicBp <= 100
            ? status("warning", "low")
            : systolicBp >= 180 || diastolicBp >= 110
              ? status("warning", "high")
              : NORMAL,
    rr:
      rr >= 30
        ? status("critical", "high")
        : rr <= 8
          ? status("critical", "low")
          : rr >= 21
            ? status("warning", "high")
            : rr <= 11
              ? status("warning", "low")
              : NORMAL,
    spo2: spo2 < 90 ? status("critical", "low") : spo2 < 94 ? status("warning", "low") : NORMAL,
    temp:
      temp >= 39.5
        ? status("critical", "high")
        : temp < 35
          ? status("critical", "low")
          : temp >= 38
            ? status("warning", "high")
            : temp < 36
              ? status("warning", "low")
              : NORMAL,
  };
}

/** NEWS2 parameter scores (0–3) for the monitored vitals. */
export function earlyWarningScores(vitals: RuntimeVitals): Record<MonitorVital, number> {
  const { hr, systolicBp, rr, spo2, temp } = vitals;
  return {
    hr: hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3,
    bp:
      systolicBp <= 90
        ? 3
        : systolicBp <= 100
          ? 2
          : systolicBp <= 110
            ? 1
            : systolicBp < 220
              ? 0
              : 3,
    rr: rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3,
    spo2: spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0,
    temp: temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2,
  };
}

/** NEWS2 aggregate at or above which the patient needs an emergency response. */
const CRITICAL_SCORE = 7;
/** NEWS2 aggregate at or above which the patient needs urgent review. */
const CONCERNING_SCORE = 5;

/** Which monitored vitals a deterioration effect pushes, and which way. */
function pushedVitals(effect: VitalsDelta): Partial<Record<MonitorVital, VitalDirection>> {
  const pushed: Partial<Record<MonitorVital, VitalDirection>> = {};
  const direction = (delta: number): VitalDirection => (delta > 0 ? "high" : "low");
  if (effect.hr) pushed.hr = direction(effect.hr);
  const bp = effect.systolicBp || effect.diastolicBp;
  if (bp) pushed.bp = direction(bp);
  if (effect.rr) pushed.rr = direction(effect.rr);
  if (effect.spo2) pushed.spo2 = direction(effect.spo2);
  if (effect.temp) pushed.temp = direction(effect.temp);
  return pushed;
}

function raise(current: StabilityLevel, to: StabilityLevel): StabilityLevel {
  return LEVEL_RANK[to] > LEVEL_RANK[current] ? to : current;
}

/** How stable the patient is right now, in the context of their case. */
export function assessStability(
  state: Pick<GameState, "vitals" | "completedActions" | "appliedDeteriorationRuleIds">,
  caseDefinition: Pick<MedicalCase, "deteriorationRules">,
): StabilityAssessment {
  const vitals = vitalStatus(state.vitals);
  const scores = earlyWarningScores(state.vitals);
  const warningScore = MONITOR_VITALS.reduce((sum, key) => sum + scores[key], 0);

  const completed = new Set(state.completedActions.map((entry) => entry.actionId));
  const fired = new Set(state.appliedDeteriorationRuleIds);
  const unresolved = caseDefinition.deteriorationRules.filter(
    (rule) => fired.has(rule.id) && !completed.has(rule.action),
  );
  const lethal = unresolved.filter((rule) => rule.lossAtMinute !== undefined);

  // Context turns an abnormal reading dangerous: the case is driving it
  // towards a loss, or it is one of the worst readings in a high aggregate.
  const promote = (key: MonitorVital) => {
    if (vitals[key].severity === "warning") vitals[key] = { ...vitals[key], severity: "critical" };
  };
  for (const rule of lethal) {
    for (const [key, direction] of Object.entries(pushedVitals(rule.effect)) as Array<
      [MonitorVital, VitalDirection]
    >) {
      if (vitals[key].direction === direction) promote(key);
    }
  }
  if (warningScore >= CRITICAL_SCORE) {
    for (const key of MONITOR_VITALS) if (scores[key] === 3) promote(key);
  }

  let level: StabilityLevel = "stable";
  for (const key of MONITOR_VITALS) {
    if (vitals[key].severity === "critical") level = raise(level, "critical");
    else if (vitals[key].severity === "warning") level = raise(level, "concerning");
  }
  if (warningScore >= CRITICAL_SCORE || lethal.length > 0) level = raise(level, "critical");
  if (warningScore >= CONCERNING_SCORE || unresolved.length > 0) level = raise(level, "concerning");

  return {
    level,
    warningScore,
    vitals,
    unresolvedRuleIds: unresolved.map((rule) => rule.id),
    lifeThreatening: lethal.length > 0,
  };
}

/** One continuous stretch of the encounter during which the patient is critical. */
export interface CriticalEpisode {
  /** 1 for the first critical stretch of the encounter, 2 after a relapse… */
  index: number;
  /** Case minute the stretch began (0 when the patient arrived critical). */
  startedAtMinute: number;
  /** How many times the patient got worse again during it. */
  escalations: number;
  /** A treatment was started while the patient was critical. */
  treated: boolean;
  /**
   * The latest change was the patient getting worse although treatment had
   * been tried. Cleared by a later treatment that holds them steady.
   */
  worseAfterTreatment: boolean;
}

export interface StabilityAlert {
  assessment: StabilityAssessment;
  /** The current critical stretch; null whenever the patient is not critical. */
  episode: CriticalEpisode | null;
}

interface Checkpoint {
  minute: number;
  vitals: RuntimeVitals;
  /** The action whose completion produced this checkpoint (null at arrival). */
  action: CaseAction | null;
  /** Deterioration rules that fired on the way to this checkpoint. */
  firedRules: number;
  assessment: StabilityAssessment;
}

/**
 * The assessment after every completed action, by replaying the encounter
 * through the engine (deterministic: only actions move time and vitals in
 * play). Returns null when the encounter cannot be replayed against this
 * version of the case, e.g. a save from before an action was removed.
 */
function replayCheckpoints(state: GameState, caseDefinition: MedicalCase): Checkpoint[] | null {
  const actionById = new Map(caseDefinition.actions.map((action) => [action.id, action]));
  let replay = createInitialState(caseDefinition);
  const checkpoints: Checkpoint[] = [
    {
      minute: replay.timeMinute,
      vitals: replay.vitals,
      action: null,
      firedRules: 0,
      assessment: assessStability(replay, caseDefinition),
    },
  ];
  try {
    if (state.completedActions.length > 0) replay = beginCase(replay, caseDefinition);
    for (const entry of state.completedActions) {
      const firedBefore = replay.appliedDeteriorationRuleIds.length;
      replay = applyAction(replay, caseDefinition, entry.actionId);
      checkpoints.push({
        minute: replay.timeMinute,
        vitals: replay.vitals,
        action: actionById.get(entry.actionId) ?? null,
        firedRules: replay.appliedDeteriorationRuleIds.length - firedBefore,
        assessment: assessStability(replay, caseDefinition),
      });
      if (replay.status !== "active") break;
    }
  } catch {
    return null;
  }
  const last = checkpoints.at(-1)!;
  const same =
    last.minute === state.timeMinute &&
    replay.appliedDeteriorationRuleIds.length === state.appliedDeteriorationRuleIds.length &&
    (Object.keys(state.vitals) as Array<keyof RuntimeVitals>).every(
      (key) => replay.vitals[key] === state.vitals[key],
    );
  if (!same) {
    // Time passed without an action (the studio's "wait"): judge the live state too.
    checkpoints.push({
      minute: state.timeMinute,
      vitals: state.vitals,
      action: null,
      firedRules: Math.max(
        0,
        state.appliedDeteriorationRuleIds.length - replay.appliedDeteriorationRuleIds.length,
      ),
      assessment: assessStability(state, caseDefinition),
    });
  }
  return checkpoints;
}

/** Aggregate score rise, within one critical stretch, that counts as getting worse. */
const ESCALATION_SCORE_STEP = 2;
/** How much further a red vital must move (past its worst so far) to count as getting worse. */
const ESCALATION_VITAL_STEP: Record<MonitorVital, number> = {
  hr: 10,
  bp: 10,
  rr: 4,
  spo2: 3,
  temp: 0.5,
};

function monitorValue(vitals: RuntimeVitals, key: MonitorVital): number {
  return key === "bp" ? vitals.systolicBp : vitals[key];
}

/**
 * Within one critical stretch: the score's peak, and for each vital that has
 * been red, its most extreme reading (lowest if low, highest if high).
 */
interface EpisodeExtremes {
  score: number;
  red: Partial<Record<MonitorVital, { direction: VitalDirection; value: number }>>;
}

function trackExtremes(
  extremes: EpisodeExtremes,
  assessment: StabilityAssessment,
  vitals: RuntimeVitals,
): { extremes: EpisodeExtremes; worse: boolean } {
  let worse = assessment.warningScore >= extremes.score + ESCALATION_SCORE_STEP;
  const red = { ...extremes.red };
  for (const key of MONITOR_VITALS) {
    const { severity, direction } = assessment.vitals[key];
    if (severity !== "critical" || !direction) continue;
    const value = monitorValue(vitals, key);
    const previous = red[key];
    if (!previous || previous.direction !== direction) {
      worse = true; // another vital has turned red
      red[key] = { direction, value };
      continue;
    }
    const further = direction === "low" ? previous.value - value : value - previous.value;
    if (further >= ESCALATION_VITAL_STEP[key]) worse = true;
    if (further > 0) red[key] = { direction, value };
  }
  return { extremes: { score: Math.max(extremes.score, assessment.warningScore), red }, worse };
}

function startExtremes(assessment: StabilityAssessment, vitals: RuntimeVitals): EpisodeExtremes {
  const red: EpisodeExtremes["red"] = {};
  for (const key of MONITOR_VITALS) {
    const { severity, direction } = assessment.vitals[key];
    if (severity === "critical" && direction) {
      red[key] = { direction, value: monitorValue(vitals, key) };
    }
  }
  return { score: assessment.warningScore, red };
}

/**
 * Stability now, plus the story of the current critical stretch: when it
 * started, whether it has got worse, and whether treatment has been tried.
 * The patient "gets worse" when a deterioration rule fires, another vital
 * turns red, a red vital moves clearly further from normal than before, or
 * the aggregate score climbs past its peak for the stretch.
 */
export function assessStabilityAlert(
  state: GameState,
  caseDefinition: MedicalCase,
): StabilityAlert {
  const assessment = assessStability(state, caseDefinition);
  const checkpoints = replayCheckpoints(state, caseDefinition) ?? [
    { minute: state.timeMinute, vitals: state.vitals, action: null, firedRules: 0, assessment },
  ];

  let episode: CriticalEpisode | null = null;
  let episodes = 0;
  let extremes: EpisodeExtremes = { score: 0, red: {} };
  for (const point of checkpoints) {
    const current = point.assessment;
    if (current.level !== "critical") {
      episode = null;
      continue;
    }
    if (!episode) {
      episodes += 1;
      episode = {
        index: episodes,
        startedAtMinute: point.minute,
        escalations: 0,
        treated: false,
        worseAfterTreatment: false,
      };
      extremes = startExtremes(current, point.vitals);
      continue;
    }
    const tracked = trackExtremes(extremes, current, point.vitals);
    extremes = tracked.extremes;
    const worse = tracked.worse || point.firedRules > 0;
    // The stretch was already open, so this action was started on a
    // critical patient; if they are worse once it completes, the treatment
    // has not helped (or has harmed).
    const treatment = point.action?.category === "treat";
    episode = {
      ...episode,
      escalations: episode.escalations + (worse ? 1 : 0),
      worseAfterTreatment: worse
        ? episode.treated || treatment
        : episode.worseAfterTreatment && !treatment,
      treated: episode.treated || treatment,
    };
  }

  return { assessment, episode: assessment.level === "critical" ? episode : null };
}

export interface StabilityGuidance {
  id: "unstable" | "deteriorating" | "unstable_despite_treatment" | "worse_despite_treatment";
  /** Short heading, e.g. "Patient unstable". */
  title: string;
  /** One sentence. Never names a diagnosis or a treatment. */
  body: string;
}

/**
 * The prompt shown while the patient is critical. It asks the student to
 * reprioritise and leaves the choice of intervention to them.
 */
export function stabilityGuidance(episode: CriticalEpisode): StabilityGuidance {
  if (episode.worseAfterTreatment) {
    return {
      id: "worse_despite_treatment",
      title: "Worse despite treatment",
      body: "The patient is deteriorating despite treatment. Reassess your management.",
    };
  }
  if (episode.treated) {
    return {
      id: "unstable_despite_treatment",
      title: "Still unstable",
      body: "The patient remains unstable despite treatment. Reassess your management.",
    };
  }
  if (episode.escalations > 0) {
    return {
      id: "deteriorating",
      title: "Deteriorating further",
      body: "The patient is getting worse. Consider whether immediate treatment is needed.",
    };
  }
  return {
    id: "unstable",
    title: "Reassess priorities",
    body: "The patient is unstable. Consider immediate treatment actions for stabilisation.",
  };
}
