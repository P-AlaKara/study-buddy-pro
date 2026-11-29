import type { AttemptState } from "../../pathways/engine/lifecycle";
import type { MicroscopyActivityDef } from "../../pathways/engine/types";
import { annotationName, getAnnotation, VALIDATION_CONTEXT } from "../content";
import type { Pt } from "../geometry";
import type { OverlayRegion } from "../viewer/microscope-viewer";

/**
 * What the microscope shows and how clicks are interpreted for an activity (pure apart from
 * content lookups). Before an answer-sensitive item is resolved nothing here carries a name;
 * numbered markers use neutral numbers.
 */

export interface ActivityViewerState {
  regions: OverlayRegion[];
  selectMode: "annotation" | "point" | "none";
  pointMarker: Pt | null;
  pointTone: "pending" | "correct" | "wrong";
}

export const isResolved = (a: AttemptState) => a.phase === "correct" || a.phase === "revealed";

/** Specimen the activity is answered on (null for gallery / dual / text-only templates). */
export function activitySpecimen(def: MicroscopyActivityDef): string | null {
  return "specimenId" in def ? def.specimenId : null;
}

function region(
  id: string,
  tone: OverlayRegion["tone"],
  extra: Partial<OverlayRegion> = {},
): OverlayRegion | null {
  const an = getAnnotation(id);
  if (!an) return null;
  return { id, geometry: an.geometry, tone, outline: true, name: annotationName(an), ...extra };
}

export function activityViewerState(
  def: MicroscopyActivityDef,
  a: AttemptState,
  opts: { numbered: boolean; pendingTerm: string | null },
): ActivityViewerState {
  const resolved = isResolved(a);
  const checked = a.phase !== "answering" && !!a.result;
  const out: ActivityViewerState = {
    regions: [],
    selectMode: "none",
    pointMarker: null,
    pointTone: "pending",
  };
  const r = a.response;

  switch (def.template) {
    case "identify_image_region": {
      if (!("specimenId" in def)) break;
      if (r?.kind === "point") {
        out.pointMarker = { x: r.x, y: r.y };
        if (checked) out.pointTone = a.result?.correct ? "correct" : "wrong";
      }
      if (resolved) {
        for (const id of def.accepted) {
          const x = region(id, "correct");
          if (x) out.regions.push(x);
        }
        // Name the region the student actually marked, if it was a known wrong one.
        const hit =
          r?.kind === "point"
            ? Object.keys(def.wrongFeedback ?? {}).find((id) =>
                VALIDATION_CONTEXT.hitRegion!(id, r),
              )
            : r?.kind === "region"
              ? r.id
              : undefined;
        if (hit && !def.accepted.includes(hit)) {
          const x = region(hit, "wrong");
          if (x) out.regions.push(x);
        }
        break;
      }
      if (opts.numbered && def.candidates) {
        out.selectMode = a.phase === "answering" || a.phase === "incorrect" ? "annotation" : "none";
        def.candidates.forEach((id, i) => {
          const an = getAnnotation(id);
          if (!an) return;
          const chosen = r?.kind === "region" && r.id === id;
          out.regions.push({
            id,
            geometry: an.geometry,
            tone: chosen
              ? checked
                ? a.result?.correct
                  ? "correct"
                  : "wrong"
                : "selected"
              : "candidate",
            outline: false,
            marker: { ...an.label, text: String(i + 1) },
            ariaLabel: `Region ${i + 1}`,
          });
        });
      } else {
        out.selectMode = a.phase === "answering" || a.phase === "incorrect" ? "point" : "none";
      }
      break;
    }
    case "label_micrograph": {
      const value = r?.kind === "map" ? r.value : {};
      def.targets.forEach((t, i) => {
        const an = getAnnotation(t.annotationId);
        if (!an) return;
        const ok = checked || resolved ? value[t.id] === def.answer[t.id] : undefined;
        out.regions.push({
          id: t.id,
          geometry: an.geometry,
          tone: ok === undefined ? "target" : ok ? "correct" : "wrong",
          outline: resolved,
          marker: { ...an.label, text: String(i + 1) },
          ...(resolved ? { name: annotationName(an) } : {}),
          ariaLabel: `Target ${i + 1}`,
        });
      });
      out.selectMode = opts.pendingTerm && !resolved ? "annotation" : "none";
      break;
    }
    case "spot_the_error": {
      const flagged = r?.kind === "set" ? r.ids : [];
      def.claims.forEach((c, i) => {
        const an = getAnnotation(c.annotationId);
        if (!an) return;
        const on = flagged.includes(c.id);
        const ok = checked || resolved ? c.wrong === on : undefined;
        out.regions.push({
          id: c.id,
          geometry: an.geometry,
          tone: ok === undefined ? (on ? "selected" : "target") : ok ? "correct" : "wrong",
          outline: true,
          marker: { ...an.label, text: String(i + 1) },
          // The claim text is the (possibly wrong) label being judged — always shown.
          name: resolved && c.wrong ? `✕ ${c.text}` : c.text,
          alwaysNamed: true,
          ariaLabel: `Label ${i + 1}: ${c.text}`,
        });
      });
      out.selectMode = resolved ? "none" : "annotation";
      break;
    }
    default:
      break;
  }
  return out;
}
