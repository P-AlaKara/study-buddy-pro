import type { ActivityTags, CameraStop, Difficulty, SceneConfig, Visual } from "../schema";

/**
 * Small authoring helpers shared by the Lower Limb modules. They only build plain data (the same
 * shapes the pilot module writes out longhand), so content stays declarative and testable.
 */

/** A lesson scene: guided labels by default, everything else optional. */
export function scene(
  show: string[],
  camera: CameraStop,
  extra: Partial<Omit<SceneConfig, "show" | "camera">> = {},
): Visual {
  return { kind: "scene", scene: { labels: "guided", ...extra, show, camera } };
}

/** The same scene with no names at all (identification and retrieval). */
export const bare = (
  show: string[],
  camera: CameraStop,
  extra: Partial<Omit<SceneConfig, "show" | "camera" | "labels" | "guidedLabels">> = {},
): Visual => scene(show, camera, { ...extra, labels: "none" });

export const diagram = (diagramId: string, labels: boolean, highlight?: string[]): Visual => ({
  kind: "diagram",
  diagramId,
  labels,
  ...(highlight ? { highlight } : {}),
});

/** Camera stop helper. */
export const cam = (view: CameraStop["view"], focus?: string[], margin?: number): CameraStop => ({
  view,
  ...(focus ? { focus } : {}),
  ...(margin ? { margin } : {}),
});

/** Tag factory for one module's region. */
export const tagger =
  (region: string) =>
  (
    topics: string[],
    systems: string[] = ["muscular"],
    difficulty: Difficulty = "introductory",
  ): ActivityTags => ({ discipline: "gross-anatomy", region, systems, topics, difficulty });

/** Neutral outline title for a Test Yourself item (never names the answer). */
export const testTitle = (n: number, topic: string) => `Item ${n} · ${topic}`;

/** Labels list helper: `labels(A, B)` → `[{ id: A }, { id: B }]`. */
export const labels = (...ids: string[]) => ids.map((id) => ({ id }));

/** Highlight list helper. */
export const hl = (tone: "primary" | "secondary", ...ids: string[]) =>
  ids.map((id) => ({ id, tone }));

export const STANDARD_REVIEW_NOTES = [
  "All text, answers, hints and clinical cases were drafted with AI assistance from standard anatomical knowledge and published ahead of expert review; they need review by an anatomist and a clinician.",
  "Asset mappings, anchors, derived landmarks and the spatial relationships the lessons rely on are verified automatically against the shipped geometry (npm run test:anatomy-pathways); this is not a substitute for expert review.",
  "Textbook references need edition and page numbers recorded during review.",
  "Schematics are simplified and not to scale; they need review for accuracy.",
];
