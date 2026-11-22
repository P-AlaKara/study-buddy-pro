// Content schema for "task" stations: Data Interpretation, Clinical Reasoning &
// Management, and Clinical Handover & Case Presentation. These stations are not
// patient chats — the student works through structured sections against an
// explicit rubric, then meets the examiner for the viva.
import type { EcgTracing, PatientAvatarConfig } from "../case-challenge/schema.js";
import type {
  ExaminerQuestion,
  OsceScenarioMeta,
  OsceStandardSetting,
  TaskStationType,
} from "./schema.js";

/** Who leads the task stage: Dr. Ambrose or a simulated receiving clinician. */
export interface StationActor {
  kind: "examiner" | "clinician";
  name: string;
  title: string;
  sex: string;
  /** Required for clinicians (rendered with the shared patient avatar system). */
  avatar?: PatientAvatarConfig;
}

interface ArtifactBase {
  id: string;
  title: string;
  caption?: string;
}

export interface LabRowItem {
  parameter: string;
  result: string;
  unit: string;
  reference: string;
  flag: "high" | "low" | "critical" | null;
}

export interface LabTableArtifact extends ArtifactBase {
  kind: "lab_table";
  rows: LabRowItem[];
  footnote?: string;
}

export interface ImageArtifact extends ArtifactBase {
  kind: "image";
  src: string;
  altText: string;
  attribution: string;
  sourceUrl: string;
}

export interface EcgArtifact extends ArtifactBase {
  kind: "ecg";
  ecg: EcgTracing;
}

export interface ObservationsArtifact extends ArtifactBase {
  kind: "observations";
  items: Array<{ label: string; value: string; flag: "normal" | "abnormal" | "critical" }>;
}

export interface TextArtifact extends ArtifactBase {
  kind: "text";
  paragraphs: string[];
}

/** StationArtifact: a piece of clinical material on the desk. */
export type StationArtifact =
  LabTableArtifact | ImageArtifact | EcgArtifact | ObservationsArtifact | TextArtifact;

export interface TaskSection {
  id: string;
  /** Short tab label, e.g. "Situation". */
  label: string;
  title: string;
  /** Free-form instruction shown above the answer box. */
  prompt: string;
  placeholder: string;
  /** What the actor says when the student opens this section (optional). */
  actorLine?: string;
  /** Shown in Learn mode only. */
  teachingPoint: string;
  /** One Practice-mode hint (costs marks). */
  hint: string;
}

export interface TaskOption {
  id: string;
  text: string;
  correct: boolean;
  /** When set, choosing this option records a safety flag with this label. */
  unsafe?: string;
  /** Learn-mode / debrief feedback for this option. */
  feedback?: string;
}

export interface TaskRubricCriterion {
  id: string;
  label: string;
}

/**
 * One marksheet line. In Guided mode it is earned through its structured
 * choice; in Free-form mode an AI evaluator must quote evidence for it from the
 * student's written answer to `sectionId`.
 */
export interface TaskRubricItem {
  id: string;
  criterionId: string;
  sectionId: string;
  label: string;
  marks: number;
  /** Omission is recorded as a safety concern (never an automatic fail). */
  safetyCritical: boolean;
  /** What the evaluator may accept as evidence (never shown to students). */
  aiGuidance: string;
  guided: {
    prompt: string;
    type: "single" | "multi";
    options: TaskOption[];
    explanation: string;
  };
}

export interface OsceTaskStation {
  kind: "task";
  id: string;
  type: TaskStationType;
  /** Handover stations only: SBAR handover or a traditional case presentation. */
  handoverFormat?: "sbar" | "case_presentation";
  reviewStatus: "needs_clinician_review" | "clinician_reviewed";
  title: string;
  setting: string;
  scenario: OsceScenarioMeta;
  readingSeconds: number;
  taskSeconds: number;
  vivaSeconds: number;
  candidateInstructions: string;
  stationTask: string;
  restrictions: string[];
  actor: StationActor;
  openingLine: string;
  workspaceEyebrow: string;
  workspaceTitle: string;
  /** Optional short case summary chips (e.g. observations) above the tasks. */
  summary?: { title: string; body: string; chips: string[] };
  materials: StationArtifact[];
  sections: TaskSection[];
  rubric: { criteria: TaskRubricCriterion[]; items: TaskRubricItem[] };
  examinerQuestions: ExaminerQuestion[];
  /** Marks deducted per Practice hint. */
  hintCost: number;
  standardSetting: OsceStandardSetting;
  /** Ground truth for AI grading; never shown before the debrief. */
  clinicalTruth: { keyFindings: string[]; diagnosis: string; safetyPriorities: string[] };
}
