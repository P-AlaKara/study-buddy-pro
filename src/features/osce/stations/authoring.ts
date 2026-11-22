// Compact authoring helpers for conversation stations. Content stays plain
// data; these only fill the many optional card fields with safe defaults.
import type {
  ExaminerQuestion,
  OsceCard,
  OsceChecklistItem,
  OsceClinicalFact,
  OsceClinicalFactCategory,
  OsceStation,
  RapportBand,
} from "../schema.js";

type CardExtras = Partial<
  Omit<OsceCard, "id" | "category" | "label" | "style" | "timeCostSec" | "replies">
>;

/** card(id, category, label, style, seconds, [low, mid, high], extras) */
export function card(
  id: string,
  category: string,
  label: string,
  style: OsceCard["style"],
  timeCostSec: number,
  replies: [string, string, string],
  extras: CardExtras = {},
): OsceCard {
  return {
    id,
    category,
    label,
    style,
    timeCostSec,
    replies: { low: replies[0], mid: replies[1], high: replies[2] },
    repeatable: false,
    sensitive: false,
    earlyRapportPenalty: 0,
    unlockedBy: [],
    availableOnlyInWindowOfCue: null,
    revealsFacts: [],
    satisfies: [],
    penalises: [],
    rapportDelta: 0,
    examinerReaction: "none",
    triggersCue: null,
    triggersCurveball: false,
    ...extras,
  };
}

export function fact(
  value: string,
  category: OsceClinicalFactCategory,
  importance: OsceClinicalFact["importance"] = "routine",
  disclosure: OsceClinicalFact["disclosure"] = "ask_only",
  patientWording?: string,
  minimumRapportBand?: Exclude<RapportBand, "low">,
): OsceClinicalFact {
  return {
    value,
    category,
    importance,
    disclosure,
    ...(patientWording ? { patientWording } : {}),
    ...(minimumRapportBand ? { minimumRapportBand } : {}),
  };
}

/** item(id, domain, label, weight, coachingLine, criticalFailIfMissing) */
export function item(
  id: string,
  domain: string,
  label: string,
  weight: number,
  coachingLine: string,
  criticalFailIfMissing = false,
): OsceChecklistItem {
  return { id, domain, label, weight, coachingLine, criticalFailIfMissing };
}

export function question(
  id: string,
  prompt: string,
  type: ExaminerQuestion["type"],
  options: Array<[id: string, text: string, correct: boolean]>,
  explanation: string,
  extras: Pick<ExaminerQuestion, "focus" | "marks" | "markingPoints"> = {},
): ExaminerQuestion {
  return {
    id,
    prompt,
    type,
    options: options.map(([optionId, text, correct]) => ({ id: optionId, text, correct })),
    explanation,
    ...extras,
  };
}

/** Shared rating configuration (only displayed once a pass mark is approved). */
export const DEFAULT_RATING_THRESHOLDS: OsceStation["ratingThresholds"] = {
  borderline: 45,
  pass: 58,
  good: 72,
  excellent: 86,
  criticalFailCap: "clear_fail",
  componentWeights: {
    checklist: 0.6,
    communication: 0.15,
    timeManagement: 0.1,
    examinerQuestions: 0.15,
  },
  communicationCaps: { borderlineIfRapportBelow: 35, borderlineIfCommunicationBelow: 40 },
};

export const DEFAULT_IDLE_DRIFT: OsceStation["idleDrift"] = {
  startsAfterRealSeconds: 20,
  realSecondsPerSimulatedSecond: 2,
  pausedInLearn: true,
};

export const HISTORY_DOMAINS: OsceStation["rubricDomains"] = [
  { id: "opening_and_consent", label: "Introduction and consent" },
  { id: "history_content", label: "History structure and relevant questions" },
  { id: "risk_and_red_flags", label: "Red flags and risk factors" },
  { id: "ice", label: "Patient perspective (ideas, concerns, expectations)" },
  { id: "communication", label: "Communication and rapport" },
  { id: "closing_and_safety", label: "Summary and safe next steps" },
];

export const COUNSELLING_DOMAINS: OsceStation["rubricDomains"] = [
  { id: "opening_and_consent", label: "Opening and structure" },
  { id: "communication", label: "Communication clarity" },
  { id: "empathy", label: "Empathy and emotional support" },
  { id: "accuracy", label: "Accuracy of explanations" },
  { id: "involvement", label: "Patient involvement and shared plan" },
  { id: "understanding", label: "Checking understanding and safety-netting" },
];
