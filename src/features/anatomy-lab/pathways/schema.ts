import type { SectionKey } from "../content/schema";
import type { ViewPreset } from "../engine/viewer-types";
import type { LandmarkKey } from "./content/anchors";
import type { ActivityDef } from "./engine/types";

/**
 * Guided Anatomy Pathways — content model.
 *
 *   Anatomy Lab → Pathway → Module → Stage → Step (each step carries one Activity)
 *
 * Content is data: adding a module means authoring and reviewing a `ModuleDef` (and, when 3D
 * geometry is missing, a `DiagramDef`), not writing components. Structures are referenced by the
 * canonical catalogue ids used by the Free Anatomy Explorer (FMA concept ids or `medley:` ids),
 * never by display names or renderer indices.
 */

/** Editorial lifecycle. Only `published` content may be presented as complete. */
export type PublicationStatus = "planned" | "draft" | "in-review" | "published";

export type StageKey = "discover" | "interact" | "apply" | "test";
export const STAGES: StageKey[] = ["discover", "interact", "apply", "test"];

export const STAGE_META: Record<StageKey, { label: string; purpose: string; verb: string }> = {
  discover: {
    label: "Discover",
    purpose: "Guided exploration: orientation, structures, relationships and why they matter.",
    verb: "Explore",
  },
  interact: {
    label: "Interact",
    purpose: "Recognise and rebuild the anatomy yourself, with less help each time.",
    verb: "Practise",
  },
  apply: {
    label: "Apply",
    purpose: "Reason about spatial, functional and clinical anatomy.",
    verb: "Apply",
  },
  test: {
    label: "Test Yourself",
    purpose: "Independent recall without hints or labels. Nothing is scored or stored.",
    verb: "Test",
  },
};

export type Difficulty = "introductory" | "intermediate" | "advanced";

export interface SourceRecord {
  id: string;
  title: string;
  /** Author or organisation. */
  author: string;
  bibliographic?: string;
  url?: string;
  /** Content or asset version. */
  version?: string;
  license: string;
  attribution?: string;
  reviewStatus: "unreviewed" | "reviewed";
  /** What this source is used for in Medley. */
  usage: string;
}

export interface LearningObjective {
  id: string;
  text: string;
}

// --------------------------------------------------------------------------- editorial coverage

export type CoverageDimension =
  | "orientation"
  | "terminology"
  | "landmarks"
  | "surfaces"
  | "boundaries"
  | "compartments"
  | "identification-multiple-views"
  | "relationships"
  | "nerve-courses"
  | "vessel-courses"
  | "muscle-attachments"
  | "muscle-actions"
  | "innervation"
  | "arterial-supply"
  | "venous-drainage"
  | "lymphatic-drainage"
  | "joint-anatomy"
  | "functional-significance"
  | "clinical-significance"
  | "independent-retrieval"
  | "alternative-representations";

export const COVERAGE_DIMENSIONS: CoverageDimension[] = [
  "orientation",
  "terminology",
  "landmarks",
  "surfaces",
  "boundaries",
  "compartments",
  "identification-multiple-views",
  "relationships",
  "nerve-courses",
  "vessel-courses",
  "muscle-attachments",
  "muscle-actions",
  "innervation",
  "arterial-supply",
  "venous-drainage",
  "lymphatic-drainage",
  "joint-anatomy",
  "functional-significance",
  "clinical-significance",
  "independent-retrieval",
  "alternative-representations",
];

export type CoverageEntry =
  | { status: "covered"; objectiveIds: string[]; stepIds: string[]; note?: string }
  | { status: "not-applicable"; reason: string }
  /** `essential` unavailable dimensions block any claim of comprehensive coverage. */
  | { status: "unavailable"; essential: boolean; reason: string };

// --------------------------------------------------------------------------- visuals

/**
 * A lesson's visual configuration for the 3D workspace, applied to the module's already-loaded
 * scene. Structure ids are resolved to the module's side.
 */
export interface SceneConfig {
  /** Structures shown. Everything else in the lesson scene is hidden. */
  show: string[];
  /** Translucent structures (0–1). */
  opacity?: Record<string, number>;
  /** "primary" = selection colour, "secondary" = related colour. */
  highlight?: { id: string; tone: "primary" | "secondary" }[];
  /**
   * "none": no names anywhere (retrieval). "selected": the name of what the student selects.
   * "guided": the lesson's own labels (`guidedLabels`) plus selection names.
   */
  labels: "none" | "selected" | "guided";
  /**
   * Lesson labels. `landmark` places the label on a verified derived landmark of that structure
   * (content/anchors.ts) instead of on the structure itself.
   */
  guidedLabels?: { id: string; text?: string; landmark?: LandmarkKey }[];
  camera: CameraStop;
}

export interface CameraStop {
  view: ViewPreset;
  /** Structures to frame. Defaults to everything shown. */
  focus?: string[];
  /** Extra context around the framed structures (1 = tight fit). */
  margin?: number;
}

export type Visual =
  | { kind: "scene"; scene: SceneConfig }
  | {
      kind: "diagram";
      diagramId: string;
      /** Diagram region ids to emphasise. */
      highlight?: string[];
      /** Show the diagram's own text labels (false during retrieval). */
      labels: boolean;
      /** Shapes drawn only after the activity is resolved (e.g. a hernia sac in a case). */
      revealAfter?: string[];
    };

// --------------------------------------------------------------------------- steps

export interface DeepDiveRef {
  /** Canonical id of a reference record (content/records.ts). */
  structureId: string;
  sections: SectionKey[];
}

export interface StepDef {
  /** Stable id, unique within the module. Never reused for a different step. */
  id: string;
  title: string;
  /**
   * Title shown in the outline and recap before an answer is submitted (retrieval items must not
   * give the answer away in their titles). Defaults to `title`.
   */
  neutralTitle?: string;
  required: boolean;
  objectiveIds: string[];
  /** Learning unit within the stage (Discover A–F), used for grouping in the outline. */
  unit?: string;
  /** Concise explanation (short paragraphs). */
  body?: string[];
  /** Relevant facts. */
  facts?: { label: string; text: string }[];
  /** Why it matters. */
  significance?: string;
  /** Expandable details reused from the structure reference records. */
  deepDives?: DeepDiveRef[];
  visual: Visual;
  activity: ActivityDef;
  /** For retrieval/apply items: the instructional step to review. */
  reviewStepId?: string;
  /** Short concept name used in the Test Yourself recap ("Boundaries of the triangle"). */
  concept?: string;
  tags: ActivityTags;
  sourceIds: string[];
}

export interface ActivityTags {
  discipline: "gross-anatomy";
  region: string;
  systems: string[];
  topics: string[];
  difficulty: Difficulty;
}

export interface StageDef {
  key: StageKey;
  /** One-line intent shown on the stage card. */
  summary: string;
  steps: StepDef[];
}

export interface ModuleDef {
  id: string;
  title: string;
  description: string;
  status: PublicationStatus;
  /** Semantic content version; bump on any change to step ids or requirements. */
  version: string;
  /** Older step ids mapped to their replacements (progress migration). */
  stepIdMigrations?: Record<string, string>;
  difficulty: Difficulty;
  /** Limb side the 3D lessons use. */
  side: "right" | "left";
  estimatedMinutes?: number;
  objectives: LearningObjective[];
  /** Optional preparation, shown as a suggestion only (never a lock). */
  preparation?: string;
  stages: StageDef[];
  coverage: Record<CoverageDimension, CoverageEntry>;
  /** Structures loaded once for the whole module; step visuals only toggle them. */
  sceneStructures: string[];
  /**
   * View-aware label and marker anchors (generated by scripts/anatomy-pathways/compute-anchors.ts):
   * view key → structure id → a visible vertex of that structure. See anchor-needs.ts.
   */
  viewAnchors: Record<string, Record<string, [number, number, number]>>;
  /** Geometry packs the lesson scene needs (verified by tests), prefetched from the overview. */
  prefetch: string[];
  sourceIds: string[];
  /** Medical and editorial review. `approved` is required for publication. */
  review: {
    medical: "not-started" | "in-progress" | "approved";
    reviewer?: string;
    reviewedOn?: string;
    assetsVerified: boolean;
    mediaRightsDocumented: boolean;
    accessibilityAlternatives: boolean;
    notes: string[];
  };
}

/** A module that is planned in a pathway's sequence but has no usable content yet. */
export interface PlannedModule {
  id: string;
  title: string;
  description: string;
  status: "planned";
}

export type PathwayModule = ModuleDef | PlannedModule;

export type PathwayCategory =
  "lower-limb" | "upper-limb" | "thorax" | "abdomen-pelvis" | "head-neck" | "back" | "neuroanatomy";

export interface PathwayDef {
  id: string;
  title: string;
  category: PathwayCategory;
  description: string;
  overview: string;
  /** Region shown on the pathway illustration (body-map shape key). */
  illustration:
    "lower-limb" | "upper-limb" | "thorax" | "abdomen-pelvis" | "head-neck" | "back" | "neuro";
  regionLabel: string;
  systems: string[];
  difficulty?: Difficulty;
  status: PublicationStatus;
  version: string;
  outcomes: string[];
  /** Sub-regions the pathway covers (catalogue description). */
  scope: string[];
  modules: PathwayModule[];
}

export const isAuthoredModule = (m: PathwayModule): m is ModuleDef => m.status !== "planned";
