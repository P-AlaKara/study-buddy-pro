import { EXPLANATIONS } from "../engine/anatomy";
import { getStructure, registerReference, type Catalog, type Structure } from "../catalog/catalog";
import { CONTENT_RECORDS } from "./records";
import type { AnatomyContentRecord } from "./schema";

export const RECORDS = new Map(CONTENT_RECORDS.map((r) => [r.id, r]));

/** Add content-only structures to the catalogue so they can be searched and selected. */
export function registerContentReferences(catalog: Catalog) {
  for (const r of CONTENT_RECORDS) {
    // Records whose geometry is missing — content-only anatomy, or a supplement that failed to
    // load — are still searchable and selectable; the panel then says there is no 3D model.
    if (catalog.structures.has(r.id) || catalog.groupConcepts.has(r.id)) continue;
    registerReference(
      catalog,
      { id: r.id, name: r.name, type: r.type, regionIds: r.regionIds, systems: r.systemIds },
      r.geometry === "components" ? (r.componentStructureIds ?? []) : [],
    );
  }
}

export interface ResolvedContent {
  /** A record that describes exactly this structure (or this structure on either side). */
  record?: AnatomyContentRecord;
  /** "exact" = keyed by this id; "side" = keyed by the side-less concept of this lateral structure. */
  via?: "exact" | "side";
  /**
   * A record for a larger structure this one is part of. Only ever shown explicitly labelled as
   * the parent's overview — never presented as information about the selected structure.
   */
  parent?: { record: AnatomyContentRecord; structure: Structure };
  /** Brief upstream organ overview, only for an exact organ-name match (e.g. "Stomach"). */
  overview?: string;
}

export function resolveContent(catalog: Catalog, s: Structure): ResolvedContent {
  const exact = RECORDS.get(s.id);
  if (exact) return { record: exact, via: "exact" };
  if (s.bilateralId) {
    const side = RECORDS.get(s.bilateralId);
    if (side) return { record: side, via: "side" };
  }
  const out: ResolvedContent = {};
  const overview = EXPLANATIONS[s.name.toLowerCase()];
  if (overview) out.overview = overview;
  // Smallest recorded group whose meshes include all of this structure's meshes.
  if (s.parts.length > 0) {
    let best: { record: AnatomyContentRecord; structure: Structure } | undefined;
    for (const r of CONTENT_RECORDS) {
      if (r.id === s.id || r.geometry !== "dataset") continue;
      const g = getStructure(catalog, r.id);
      if (!g || g.kind !== "group") continue;
      const set = new Set(g.parts);
      if (!s.parts.every((i) => set.has(i))) continue;
      if (!best || g.parts.length < best.structure.parts.length) best = { record: r, structure: g };
    }
    if (best) out.parent = best;
  }
  return out;
}
