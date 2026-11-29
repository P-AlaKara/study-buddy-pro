import { ANSWER_SENSITIVE, type MicroscopyActivityDef } from "../pathways/engine/types";
import { LICENCES } from "./licences";
import type { AssetRecord } from "./schema";

/**
 * Display policy (pure): what the workspace may show for a specimen in each mode. This is where
 * answer leakage is prevented — names, annotations, reference text, filenames and attribution
 * titles are suppressed while an answer-sensitive item is unresolved.
 */

export type ViewMode =
  | "explore"
  | "guide"
  | "activity"
  | "practice"
  | "compare-free"
  | "compare-guided"
  | "compare-independent";

export interface DisplayPolicy {
  /** Specimen and topic names (title bar, panel, thumbnails, alt text). */
  names: boolean;
  /** Reference annotation overlay and the annotated-structure list. */
  annotations: boolean;
  /** Specimen information / morphology panel. */
  reference: boolean;
  /** Switch to another specimen from the drawer. */
  switcher: boolean;
  /** Source title / filename / source-page link (they often name the tissue). */
  sourceTitle: boolean;
  /** Hints may be requested. */
  hints: boolean;
}

export function displayPolicy(
  mode: ViewMode,
  opts: { def?: MicroscopyActivityDef | null; resolved?: boolean } = {},
): DisplayPolicy {
  const resolved = !!opts.resolved;
  const sensitive = !!opts.def && ANSWER_SENSITIVE.has(opts.def.template);
  switch (mode) {
    case "explore":
    case "compare-free":
    case "compare-guided":
      return {
        names: true,
        annotations: true,
        reference: true,
        switcher: true,
        sourceTitle: true,
        hints: true,
      };
    case "guide":
    case "activity": {
      const hide = sensitive && !resolved;
      // Locating a structure on a named specimen leaks nothing through the name; naming the
      // tissue does.
      const nameLeaks = opts.def?.template !== "identify_image_region";
      return {
        names: !hide || !nameLeaks,
        annotations: !hide,
        reference: !hide,
        switcher: !hide,
        sourceTitle: !hide || !nameLeaks,
        hints: true,
      };
    }
    case "practice":
    case "compare-independent":
      return {
        names: resolved,
        annotations: resolved,
        reference: resolved,
        switcher: false,
        sourceTitle: resolved,
        hints: true,
      };
  }
}

/**
 * Attribution line. While the source title would reveal an answer it is withheld and the
 * creator + licence are still credited; the full credit (title, source page) follows the answer
 * and is always one labelled action away. CC BY / BY-SA allow attribution in any reasonable
 * manner for the medium, so a deferred title with an immediate creator credit is compliant.
 */
export function attributionText(a: AssetRecord, revealTitle: boolean): string {
  const l = LICENCES[a.licence];
  const title = revealTitle ? `“${a.source.title}” — ` : "";
  return `${title}${a.source.creator} · ${l?.name ?? a.licence}`;
}
