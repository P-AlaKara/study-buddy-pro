import type { PatientAvatarConfig } from "../case-challenge/schema.js";

export const OSCE_MODES = ["learn", "practice", "exam"] as const;
export type OsceMode = (typeof OSCE_MODES)[number];

/**
 * In-room source of a conversation turn. Guided cards and typed AI turns can be
 * mixed inside one conversation attempt (the student may fall back to Guided).
 */
export const OSCE_INTERACTION_MODES = ["guided", "free_form"] as const;
export type OsceInteractionMode = (typeof OSCE_INTERACTION_MODES)[number];

/**
 * How a whole attempt is conducted. Recorded with every attempt so Guided
 * (assisted) scores are never compared like-for-like with unassisted ones.
 */
export const OSCE_INTERACTION_FORMATS = ["guided", "free_form", "voice"] as const;
export type OsceInteractionFormat = (typeof OSCE_INTERACTION_FORMATS)[number];

export const OSCE_STATION_TYPES = [
  "history_taking",
  "communication",
  "data_interpretation",
  "clinical_reasoning",
  "handover",
] as const;
export type OsceStationType = (typeof OSCE_STATION_TYPES)[number];
export type ConversationStationType = Extract<OsceStationType, "history_taking" | "communication">;
export type TaskStationType = Exclude<OsceStationType, ConversationStationType>;

export const OSCE_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type OsceDifficulty = (typeof OSCE_DIFFICULTIES)[number];

/** Library metadata shared by every scenario, independent of station kind. */
export interface OsceScenarioMeta {
  specialty: string;
  system: string;
  difficulty: OsceDifficulty;
  summary: string;
  objectives: string[];
}

/**
 * A pass mark is only shown once it has been standard-set and approved for the
 * station. Until then the debrief reports marks without a pass/fail verdict.
 */
export interface OsceStandardSetting {
  passMarkApproved: boolean;
}

export const OSCE_INPUT_KINDS = ["question", "statement", "clinical_action", "unclear"] as const;
export type OsceInputKind = (typeof OSCE_INPUT_KINDS)[number];

export const OSCE_INTERACTION_RATINGS = ["good", "neutral", "bad"] as const;
export type OsceInteractionRating = (typeof OSCE_INTERACTION_RATINGS)[number];

/** Default history-taking categories (other stations declare their own). */
export const OSCE_CATEGORIES = [
  "opening",
  "presenting_complaint",
  "history_of_symptom",
  "past_and_drug_history",
  "family_and_social",
  "communicate",
  "closing",
] as const;

/** Category IDs are declared per station in `station.categories`. */
export type OsceCategory = string;

export interface OsceCategoryDefinition {
  id: OsceCategory;
  label: string;
}

/** A marksheet domain (row group) declared per station. */
export interface OsceRubricDomain {
  id: string;
  label: string;
}

export const CARD_STYLES = [
  "open",
  "closed",
  "leading",
  "judgmental",
  "jargon",
  "empathic",
  "facilitation",
  "multi_barrelled",
  "irrelevant",
  "dismissive",
] as const;
export type OsceCardStyle = (typeof CARD_STYLES)[number];

export const POOR_TECHNIQUE_STYLES = [
  "leading",
  "judgmental",
  "jargon",
  "multi_barrelled",
  "irrelevant",
  "dismissive",
] as const satisfies readonly OsceCardStyle[];

export const PATIENT_EXPRESSIONS = [
  "neutral",
  "guarded",
  "anxious",
  "in_pain",
  "relieved",
  "tearful",
  "worried",
  "irritated",
] as const;
export type PatientExpression = (typeof PATIENT_EXPRESSIONS)[number];

export type RapportBand = "low" | "mid" | "high";
export type ExaminerSignal = "nod" | "eyebrow_raised" | "slight_frown" | "impressed" | "none";
export type CurveballResponseKind =
  "false_reassurance" | "evasive" | "deflecting" | "honest_empathic";

export interface OscePatient {
  name: string;
  age: number;
  sex: string;
  /** Short role label shown under the avatar, e.g. "Simulated patient" or "Mother". */
  role?: string;
  avatar: PatientAvatarConfig;
  personality: string;
  openingLine: string;
  initialExpression: PatientExpression;
}

export type OsceClinicalFactCategory =
  | "presenting_complaint"
  | "history_of_presenting_complaint"
  | "associated_symptom"
  | "red_flag"
  | "past_medical_history"
  | "medication"
  | "allergy"
  | "family_history"
  | "social_history"
  | "ideas_concerns_expectations"
  | "examination"
  | "knowledge_and_understanding"
  | "emotional_response";

export interface OsceClinicalFact {
  value: string;
  category: OsceClinicalFactCategory;
  disclosure: "may_volunteer" | "ask_only" | "rapport_gated";
  importance: "routine" | "key" | "red_flag";
  patientWording?: string;
  minimumRapportBand?: Exclude<RapportBand, "low">;
}

export interface OsceClinicalInterpretation {
  intendedDiagnosis: string;
  differentials: string[];
  safetyPriorities: string[];
  unsupportedActions: string[];
  unknownDetailResponse: string;
}

export interface OsceCard {
  id: string;
  category: OsceCategory;
  label: string;
  style: OsceCardStyle;
  qualityTag?: string;
  timeCostSec: number;
  repeatable: boolean;
  sensitive: boolean;
  earlyRapportPenalty: number;
  unlockedBy: string[];
  availableOnlyInWindowOfCue: string | null;
  replies: Record<RapportBand, string>;
  revealsFacts: string[];
  conditionalFactReveal?: {
    minimumRapportBand: Exclude<RapportBand, "low">;
    factIds: string[];
  };
  satisfies: string[];
  penalises: string[];
  rapportDelta: number;
  examinerReaction: ExaminerSignal;
  triggersCue: string | null;
  triggersCurveball: boolean;
  curveballResponseKind?: CurveballResponseKind;
  /** Authored patient expression after this card (overrides the heuristic). */
  expression?: PatientExpression;
  /** Authored transcript kind (defaults to question/statement from the label). */
  inputKind?: "question" | "statement" | "clinical_action";
}

export interface OsceCue {
  id: string;
  type: "emotional" | "informational";
  patientLine: string;
  pickupCardIds: string[];
  idealResponseCardId: string;
  minimumRapportBand: RapportBand;
  requiresCardIds: string[];
  windowActions: number;
  missedRapportPenalty: number;
}

export interface OsceCurveball {
  triggerAtPercentClock: number;
  patientLine: string;
  responseCardIds: string[];
  criticalFailCardIds: string[];
}

export interface OsceChecklistItem {
  id: string;
  /** One of `station.rubricDomains[].id`. */
  domain: string;
  label: string;
  weight: number;
  criticalFailIfMissing: boolean;
  coachingLine: string;
}

export interface OsceCriticalFail {
  id: string;
  label: string;
  trigger: "action" | "missing_any_checklist" | "missing_all_checklist";
  triggeredBy: string[];
}

export interface ExaminerQuestionOption {
  id: string;
  text: string;
  correct: boolean;
}

/** A creditable element of a free-text viva answer. */
export interface ExaminerMarkingPoint {
  id: string;
  text: string;
  marks: number;
}

export type ExaminerQuestionFocus =
  "reasoning" | "interpretation" | "differentials" | "investigations" | "management" | "safety";

export interface ExaminerQuestion {
  id: string;
  prompt: string;
  type: "single" | "multi";
  options: ExaminerQuestionOption[];
  explanation: string;
  /** Marks available (default 3). */
  marks?: number;
  /** Free-text marking points; derived from the correct options when absent. */
  markingPoints?: ExaminerMarkingPoint[];
  focus?: ExaminerQuestionFocus;
}

export interface ModelRunStep {
  cardId: string;
  reason: string;
}

export interface RatingThresholds {
  borderline: number;
  pass: number;
  good: number;
  excellent: number;
  criticalFailCap: "clear_fail";
  componentWeights: {
    checklist: number;
    communication: number;
    timeManagement: number;
    examinerQuestions: number;
  };
  communicationCaps: {
    borderlineIfRapportBelow: number;
    borderlineIfCommunicationBelow: number;
  };
}

export interface OsceNudge {
  tier: 1 | 2 | 3;
  pointCost: number;
  text: string;
}

export const REALTIME_VOICES = [
  "alloy",
  "ash",
  "ballad",
  "cedar",
  "coral",
  "echo",
  "marin",
  "sage",
  "shimmer",
  "verse",
] as const;
export type RealtimeVoice = (typeof REALTIME_VOICES)[number];

/** Live-voice persona settings for a simulated patient. */
export interface OsceVoiceProfile {
  voice: RealtimeVoice;
  speakingStyle: string;
  /** Keywords in the patient's own speech that drive the avatar expression. */
  expressionCues: Array<{ expression: PatientExpression; keywords: string[] }>;
}

/** A conversation station: History Taking or Communication & Counselling. */
export interface OsceStation {
  kind: "conversation";
  id: string;
  type: ConversationStationType;
  reviewStatus: "needs_clinician_review" | "clinician_reviewed";
  title: string;
  setting: string;
  scenario: OsceScenarioMeta;
  /** Consultation (task) time in seconds. */
  clockSeconds: number;
  readingSeconds: number;
  /** Examiner viva time in seconds, inside the station's total time. */
  vivaSeconds: number;
  candidateInstructions: string;
  /** One-line task statement for the door note. */
  stationTask: string;
  restrictions: string[];
  examinerNote: string;
  patient: OscePatient;
  facts: Record<string, OsceClinicalFact>;
  clinicalInterpretation: OsceClinicalInterpretation;
  categories: OsceCategoryDefinition[];
  rubricDomains: OsceRubricDomain[];
  cards: OsceCard[];
  cues: OsceCue[];
  curveball: OsceCurveball;
  checklist: OsceChecklistItem[];
  criticalFails: OsceCriticalFail[];
  examinerQuestions: ExaminerQuestion[];
  modelRun: ModelRunStep[];
  nudges: [OsceNudge, OsceNudge, OsceNudge];
  ratingThresholds: RatingThresholds;
  standardSetting: OsceStandardSetting;
  idleDrift: {
    startsAfterRealSeconds: number;
    realSecondsPerSimulatedSecond: number;
    pausedInLearn: boolean;
  };
  voice: OsceVoiceProfile;
}

export const DEFAULT_EXAMINER_QUESTION_MARKS = 3;

export function examinerQuestionMarks(question: ExaminerQuestion): number {
  return question.marks ?? DEFAULT_EXAMINER_QUESTION_MARKS;
}

/** Marking points for free-text viva grading (authored, or one per correct option). */
export function examinerMarkingPoints(question: ExaminerQuestion): ExaminerMarkingPoint[] {
  if (question.markingPoints?.length) return question.markingPoints;
  const correct = question.options.filter((option) => option.correct);
  const marks = examinerQuestionMarks(question);
  return correct.map((option) => ({
    id: option.id,
    text: option.text,
    marks: Math.round((marks / Math.max(1, correct.length)) * 100) / 100,
  }));
}
