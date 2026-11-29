import type { ViewPreset } from "../../engine/viewer-types";
import type { SceneConfig, Visual } from "../schema";

/**
 * Activity templates for the shared deterministic activity engine. Definitions are pure data;
 * validation (validate.ts) and the attempt lifecycle (lifecycle.ts) know nothing about React or
 * the renderer, so the same activities can later be reused by other features (histology,
 * embryology, practice) without touching pathway progress.
 */

export type ActivityTemplate =
  | "confirm"
  | "guided_camera_step"
  | "guided_reveal"
  | "single_choice"
  | "multi_choice"
  | "identify_3d"
  | "unlabel_3d"
  | "identify_image_region"
  | "match_pairs"
  | "order_items"
  | "categorize_items"
  | "label_anchors"
  | "orientation_challenge"
  | "assemble_scene"
  | "clinical_case_chain"
  // Micrograph templates (Histology Lab); see MicroscopyActivityDef below.
  | "identify_tissue"
  | "compare_tissues"
  | "classify_tissue"
  | "label_micrograph"
  | "spot_the_error";

/**
 * How a step completes (correctness and completion are separate):
 *  - "confirm": explicit confirmation of an informational step (after visiting every stop).
 *  - "correct-or-solution": a correct answer, or reviewing the worked solution.
 *  - "submitted": submission and review of feedback, whatever the result (Test Yourself).
 *  - "auto": completes itself on a validated action (camera reached, all layers revealed).
 */
export type CompletionRule = "confirm" | "correct-or-solution" | "submitted" | "auto";

interface Base {
  /** Instruction shown above the controls. */
  prompt: string;
  /** Graduated hints: each narrows attention without giving the answer. */
  hints?: string[];
  /** Shown once the answer is correct or the solution has been revealed. */
  explanation?: string;
  completion: CompletionRule;
  /** Checks before "Show solution" is offered (default 1). */
  solutionAfter?: number;
}

export interface Choice {
  id: string;
  text: string;
  /** Specific feedback when this option is chosen wrongly. */
  feedback?: string;
}

export interface ConfirmActivity extends Base {
  template: "confirm";
  confirmLabel?: string;
}

export interface CameraStopDef {
  id: string;
  title: string;
  text: string;
  scene: SceneConfig;
}

export interface GuidedCameraActivity extends Base {
  template: "guided_camera_step";
  stops: CameraStopDef[];
  confirmLabel?: string;
}

export interface RevealLayer {
  id: string;
  label: string;
  text: string;
  visual: Visual;
}

export interface GuidedRevealActivity extends Base {
  template: "guided_reveal";
  layers: RevealLayer[];
}

export interface SingleChoiceActivity extends Base {
  template: "single_choice";
  options: Choice[];
  correct: string;
}

export interface MultiChoiceActivity extends Base {
  template: "multi_choice";
  options: Choice[];
  correct: string[];
}

export interface Identify3dActivity extends Base {
  template: "identify_3d";
  /** Canonical structure (or group) the student must select. */
  target: string;
  /**
   * Structures offered as numbered markers in the accessible alternative (must include the
   * target). Picking any structure in 3D is always allowed.
   */
  candidates: string[];
  /** Specific feedback when a particular wrong structure is chosen. */
  wrongFeedback?: Record<string, string>;
}

export interface Unlabel3dActivity extends Base {
  template: "unlabel_3d";
  target: string;
  /** Explicit accepted answers (normalised deterministically; no fuzzy matching). */
  accepted: string[];
  /** Specific feedback for common confusions (normalised answer → text). */
  wrongFeedback?: Record<string, string>;
}

export interface IdentifyImageRegionActivity extends Base {
  template: "identify_image_region";
  diagramId: string;
  target: string;
  wrongFeedback?: Record<string, string>;
}

export interface MatchPairsActivity extends Base {
  template: "match_pairs";
  prompts: { id: string; text: string }[];
  options: { id: string; text: string }[];
  answer: Record<string, string>;
  itemFeedback?: Record<string, string>;
}

export interface OrderItemsActivity extends Base {
  template: "order_items";
  items: { id: string; text: string }[];
  /** Presented order (authored, so it is deterministic and never already correct). */
  initialOrder: string[];
  correctOrder: string[];
  startLabel: string;
  endLabel: string;
}

export interface CategorizeItemsActivity extends Base {
  template: "categorize_items";
  categories: { id: string; label: string }[];
  items: { id: string; text: string }[];
  answer: Record<string, string>;
  itemFeedback?: Record<string, string>;
}

export type AnchorSurface = { kind: "diagram"; diagramId: string } | { kind: "scene" };

export interface LabelAnchorsActivity extends Base {
  template: "label_anchors";
  surface: AnchorSurface;
  /** Diagram anchors use the diagram's anchor ids; scene anchors use structure ids. */
  anchors: { id: string; ref: string }[];
  /** Label bank; may include distractors that belong nowhere. */
  labels: { id: string; text: string }[];
  answer: Record<string, string>;
}

export interface OrientationActivity extends Base {
  template: "orientation_challenge";
  target: ViewPreset;
  /** Maximum angle (degrees) between the camera direction and the target view. */
  toleranceDeg: number;
  /** Plain description of the target used in feedback ("the medial side of the right thigh"). */
  targetDescription: string;
}

export interface AssembleSceneActivity extends Base {
  template: "assemble_scene";
  /** Offered structures (shown as names); selecting one makes it visible in place. */
  candidates: string[];
  required: string[];
  /** Per-structure feedback when wrongly included or left out. */
  itemFeedback?: Record<string, string>;
}

export type CaseQuestion =
  | (SingleChoiceActivity & { id: string })
  | (MultiChoiceActivity & { id: string })
  | (Identify3dActivity & { id: string })
  | (IdentifyImageRegionActivity & { id: string });

export interface ClinicalCaseActivity extends Base {
  template: "clinical_case_chain";
  case: { title: string; context: string; findings: string[] };
  questions: CaseQuestion[];
}

export type ActivityDef =
  | ConfirmActivity
  | GuidedCameraActivity
  | GuidedRevealActivity
  | SingleChoiceActivity
  | MultiChoiceActivity
  | Identify3dActivity
  | Unlabel3dActivity
  | IdentifyImageRegionActivity
  | MatchPairsActivity
  | OrderItemsActivity
  | CategorizeItemsActivity
  | LabelAnchorsActivity
  | OrientationActivity
  | AssembleSceneActivity
  | ClinicalCaseActivity;

// ------------------------------------------------------------------ micrograph activities
//
// Histology Lab templates. They share Base, the attempt lifecycle and deterministic validation
// with the pathway templates above, but they are kept out of `ActivityDef` (the pathway content
// union) so pathway code never has to handle them. Micrograph regions are reviewed annotations
// referenced by id; geometry and hit testing are supplied through ValidationContext.hitRegion,
// so the engine never sees DOM positions or zoom.

/** Point in normalised image coordinates (0..1 across the asset's canonical frame). */
export interface ImagePoint {
  x: number;
  y: number;
}

/** identify_image_region, micrograph form: mark a point; it must fall inside a reviewed region. */
export interface MicrographRegionActivity extends Base {
  template: "identify_image_region";
  specimenId: string;
  /** Annotation ids whose regions are accepted (several regions may all be correct). */
  accepted: string[];
  /**
   * Annotation ids offered as neutral numbered regions — the keyboard / touch alternative to
   * precise pointing. Must include at least one accepted region and at least one distractor.
   */
  candidates?: string[];
  /** Specific feedback when the point falls in a known wrong region (annotation id → text). */
  wrongFeedback?: Record<string, string>;
  /** Feedback when the point falls outside every authored region. */
  missFeedback?: string;
}

/** Name the tissue shown, by curated choice or by typed name (explicit accepted answers only). */
export interface IdentifyTissueActivity extends Base {
  template: "identify_tissue";
  specimenId: string;
  answerMode: "choice" | "text";
  /** choice mode */
  options?: Choice[];
  correct?: string;
  /** text mode: explicit accepted names and aliases (normalised deterministically, no fuzzy match). */
  accepted?: string[];
  /** text mode: normalised wrong answer → specific feedback. */
  wrongFeedback?: Record<string, string>;
}

export type CompareSide = "a" | "b" | "both" | "neither";

/** Two specimens: attribute each visible observation to A, B, both or neither. */
export interface CompareTissuesActivity extends Base {
  template: "compare_tissues";
  specimenA: string;
  specimenB: string;
  statements: { id: string; text: string }[];
  answer: Record<string, CompareSide>;
  itemFeedback?: Record<string, string>;
}

/** Sort several specimens (shown as images with neutral names) into tissue categories. */
export interface ClassifyTissueActivity extends Base {
  template: "classify_tissue";
  /** Item ids are neutral ("s1"); the specimen's name is never shown before checking. */
  specimens: { id: string; specimenId: string }[];
  categories: { id: string; label: string }[];
  answer: Record<string, string>;
  itemFeedback?: Record<string, string>;
}

/** Place terms on numbered targets of an unlabelled micrograph. */
export interface LabelMicrographActivity extends Base {
  template: "label_micrograph";
  specimenId: string;
  /** Each target sits on a reviewed annotation's label anchor. */
  targets: { id: string; annotationId: string }[];
  /** Term bank; may include distractors that belong nowhere. */
  labels: { id: string; text: string }[];
  answer: Record<string, string>;
  /** Target id → explanation shown when that placement is wrong. */
  itemFeedback?: Record<string, string>;
}

/** Labels drawn on a micrograph, some deliberately wrong; the student flags the wrong ones. */
export interface SpotTheErrorActivity extends Base {
  template: "spot_the_error";
  specimenId: string;
  claims: {
    id: string;
    annotationId: string;
    text: string;
    wrong: boolean;
    /** Required for wrong claims: the correct identification and why. */
    correction?: string;
  }[];
}

/** Activities the Histology Lab runs on micrographs (plus reused choice and matching templates). */
export type MicroscopyActivityDef =
  | MicrographRegionActivity
  | IdentifyTissueActivity
  | CompareTissuesActivity
  | ClassifyTissueActivity
  | LabelMicrographActivity
  | SpotTheErrorActivity
  | SingleChoiceActivity
  | MultiChoiceActivity
  | MatchPairsActivity;

/** Everything the shared engine can validate and run. */
export type EngineActivity = ActivityDef | CaseQuestion | MicroscopyActivityDef;

export const isMicrographRegion = (d: EngineActivity): d is MicrographRegionActivity =>
  d.template === "identify_image_region" && "specimenId" in d;

/** Templates whose answer could be revealed by names, labels or reference panels. */
export const ANSWER_SENSITIVE: ReadonlySet<ActivityTemplate> = new Set<ActivityTemplate>([
  "identify_3d",
  "unlabel_3d",
  "identify_image_region",
  "label_anchors",
  "orientation_challenge",
  "identify_tissue",
  "compare_tissues",
  "classify_tissue",
  "label_micrograph",
  "spot_the_error",
]);

/** Templates that need a "Check" submission (as opposed to confirmation or automatic checks). */
export const SUBMITTED: ReadonlySet<ActivityTemplate> = new Set<ActivityTemplate>([
  "single_choice",
  "multi_choice",
  "identify_3d",
  "unlabel_3d",
  "identify_image_region",
  "match_pairs",
  "order_items",
  "categorize_items",
  "label_anchors",
  "assemble_scene",
  "clinical_case_chain",
  "identify_tissue",
  "compare_tissues",
  "classify_tissue",
  "label_micrograph",
  "spot_the_error",
]);

export interface ValidationResult {
  correct: boolean;
  /** Per-item correctness for multi-item templates. */
  items?: Record<string, boolean>;
  correctCount?: number;
  total?: number;
  /** Specific, non-punitive feedback lines. */
  messages: string[];
}

/** Catalogue-aware checks injected by the caller (tests use the real catalogue). */
export interface ValidationContext {
  /** Does a picked canonical structure belong to the target structure or group? */
  matchesStructure(picked: string, target: string): boolean;
  /** Module side, used to accept a leading "right"/"left" in typed names. */
  side?: "left" | "right";
  /**
   * Micrograph activities: does a normalised image point fall inside a reviewed annotation's
   * region (including its authored tolerance)? Supplied by the Histology Lab.
   */
  hitRegion?(annotationId: string, point: ImagePoint): boolean;
}
