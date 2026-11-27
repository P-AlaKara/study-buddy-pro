/**
 * Data-driven schematic diagrams, used where 3D geometry is missing (fascia, ligaments, the
 * femoral sheath and canal, lymph nodes) and as alternative representations. Each diagram is an
 * original Medley schematic: simplified, not to scale, and reviewed like any other content.
 *
 * Shapes with `role: "region"` are selectable answer targets (identify_image_region) and can be
 * emphasised by lessons; anchors are points for label_anchors. During retrieval the renderer hides
 * every name and gives regions neutral accessible names ("Region 3").
 */

export type DiagramTone =
  | "skin"
  | "fat"
  | "fascia"
  | "muscle"
  | "muscle-deep"
  | "bone"
  | "ligament"
  | "artery"
  | "vein"
  | "nerve"
  | "lymph"
  | "space"
  | "hernia"
  | "zone-a"
  | "zone-b"
  | "zone-c";

export interface DiagramShape {
  id: string;
  role: "region" | "decor";
  /** SVG path data in the diagram's viewBox. */
  d: string;
  tone: DiagramTone;
  /** Drawn as a thick line (nerves, vessels, ligament bands) instead of a filled area. */
  stroke?: number;
  dashed?: boolean;
  label?: string;
  labelAt?: [number, number];
  /** Text anchor for the label. */
  labelAlign?: "start" | "middle" | "end";
  /** Only drawn when a lesson highlights it (e.g. a hernia sac in a clinical case). */
  onlyWhenHighlighted?: boolean;
}

export interface DiagramDef {
  id: string;
  title: string;
  /** Neutral description for screen readers (never names an answer region). */
  description: string;
  /** What kind of view this is, shown with the orientation key. */
  view: string;
  viewBox: [number, number];
  orientation: { top: string; bottom: string; left: string; right: string };
  shapes: DiagramShape[];
  anchors: { id: string; x: number; y: number; label: string }[];
  sourceIds: string[];
  status: "draft" | "reviewed";
  /** Medley-drawn schematic; documented for the media-rights register. */
  rights: string;
}
