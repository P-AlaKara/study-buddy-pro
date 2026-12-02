/**
 * The renderer's public contract. The viewer knows nothing about regions, content records or
 * navigation: it draws parts by index with the opacity/highlight it is given, reports picks, and
 * exposes camera commands. This is the reusable surface future guided pathways and practice
 * features drive (see README "Programmatic control").
 */

export type ViewPreset =
  "anterior" | "posterior" | "left-lateral" | "right-lateral" | "superior" | "inferior" | "oblique";

export const VIEW_LABELS: Record<ViewPreset, string> = {
  anterior: "Anterior",
  posterior: "Posterior",
  "left-lateral": "Left lateral",
  "right-lateral": "Right lateral",
  superior: "Superior",
  inferior: "Inferior",
  oblique: "Oblique (¾)",
};

/**
 * Camera direction (from the target towards the camera) for each preset, in model space.
 * The dataset is Y-up, +Z anterior and +X towards the SUBJECT's left. A "left lateral" view looks
 * at the subject's left side, so the camera sits on +X.
 */
export const VIEW_DIRECTIONS: Record<ViewPreset, [number, number, number]> = {
  anterior: [0, 0.02, 1],
  posterior: [0, 0.02, -1],
  "left-lateral": [1, 0.02, 0],
  "right-lateral": [-1, 0.02, 0],
  superior: [0, 1, 0.0001],
  inferior: [0, -1, 0.0001],
  oblique: [0.35, 0.06, 1],
};

export type ExploreMode = "assembled" | "spatial" | "inventory";

export type HighlightTone = 0 | 1 | 2; // none | selected | related

export interface PartRender {
  /** Per-part opacity; 0 means hidden (not drawn, not pickable). */
  opacity: Float32Array;
  /** Per-part highlight tone. */
  highlight: Uint8Array;
}

export interface LabelSpec {
  key: string;
  text: string;
  parts: number[];
  /**
   * "selected"/"related" name labels; "guided" lesson labels; "marker" small numbered pins used
   * where names would give an answer away.
   */
  tone: "selected" | "related" | "guided" | "marker";
  /**
   * Model-space anchor (a verified point on the structure). Without it the label sits at the top
   * of the parts' bounding box, which is unhelpful for long structures such as a nerve that
   * starts in the abdomen. The anchor follows the first part's explosion offset.
   */
  at?: [number, number, number];
  /** Accessible description, when the visible text is only a number. */
  ariaLabel?: string;
}

/** Screen-space margins (px) occupied by floating panels; framing keeps structures clear of them. */
export interface ViewInsets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface CameraSnapshot {
  position: [number, number, number];
  target: [number, number, number];
}

export interface LoadStatus {
  /** Chunks still downloading for the parts currently required. */
  pending: number;
  /** Chunks required by the current scene. */
  required: number;
  failed: boolean;
}

export interface ViewerHandle {
  /**
   * Frame the given parts, keeping the current viewing direction (no surprise re-orientation).
   * With `context`, the frame is centred on the parts but never tighter than ~80% of the context's
   * size, so a small internal component is shown within its surroundings.
   */
  focus(parts: number[], opts?: { context?: number[] }): void;
  /**
   * Frame the given parts from a preset direction. `margin` > 1 leaves more surrounding context
   * (1 = the default fit). By default only the currently visible parts count (all of them if none
   * is visible); `includeHidden` frames every given part, so the result does not depend on what
   * the previous view happened to show (guided lessons, whose camera stops are authored).
   */
  frame(
    parts: number[],
    view?: ViewPreset,
    opts?: { margin?: number; includeHidden?: boolean },
  ): void;
  /** Re-orient around the current target, keeping the distance. */
  setView(view: ViewPreset): void;
  orbit(azimuthRadians: number, polarRadians: number): void;
  zoom(factor: number): void;
  pan(dxFraction: number, dyFraction: number): void;
  getCamera(): CameraSnapshot;
  setCamera(snapshot: CameraSnapshot): void;
  /** Called with the camera's world quaternion whenever the view changes. */
  subscribeCamera(listener: (q: [number, number, number, number]) => void): () => void;
  /** Retry chunks that failed to download. */
  retry(): void;
}
