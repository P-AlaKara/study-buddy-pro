import type { Atlas } from "../engine/anatomy";
import { REGION_TREE, walkRegions } from "../catalog/regions";
import { STRUCTURE_TYPE_LABELS } from "../catalog/structure-types";
import type { AnatomyContentRecord, ContentStatus } from "./schema";
import { SOURCES } from "./sources";
import { TEMPLATES } from "./templates";

const STATUSES: ContentStatus[] = ["unavailable", "draft", "reviewed", "published"];

/**
 * Validate content records before publication. With an atlas, identifiers and geometry claims are
 * checked against the shipped dataset too. Returns human-readable problems (empty = valid).
 */
export function validateContent(records: AnatomyContentRecord[], atlas?: Atlas): string[] {
  const problems: string[] = [];
  const ids = new Set(records.map((r) => r.id));
  const conceptIds = atlas ? new Set(atlas.concepts.map((c) => c.id)) : null;
  const regionIds = new Set<string>();
  walkRegions(REGION_TREE, (r) => regionIds.add(r.id));
  const resolvable = (id: string) =>
    ids.has(id) || (conceptIds ? conceptIds.has(id) : /^FMA\d+$/.test(id));
  const seen = new Set<string>();

  for (const r of records) {
    const at = `${r.id} (${r.name})`;
    if (seen.has(r.id)) problems.push(`${at}: duplicate record id`);
    seen.add(r.id);
    if (!/^FMA\d+$/.test(r.id) && !/^medley:[a-z0-9-]+$/.test(r.id))
      problems.push(`${at}: id must be an FMA id or "medley:<slug>"`);
    if (r.id.startsWith("medley:") && r.externalIdentifiers?.fmaId)
      problems.push(`${at}: a medley: record must not claim an FMA id`);
    if (r.externalIdentifiers?.fmaId && r.externalIdentifiers.fmaId !== r.id)
      problems.push(`${at}: externalIdentifiers.fmaId must equal the record id`);
    if (!r.name.trim()) problems.push(`${at}: missing name`);
    if (!(r.type in STRUCTURE_TYPE_LABELS)) problems.push(`${at}: unknown type "${r.type}"`);
    if (!STATUSES.includes(r.contentStatus)) problems.push(`${at}: invalid contentStatus`);
    if (!/^\d+\.\d+\.\d+$/.test(r.contentVersion))
      problems.push(`${at}: contentVersion must be x.y.z`);
    if (
      (r.contentStatus === "reviewed" || r.contentStatus === "published") &&
      !r.authoring.reviewedBy
    )
      problems.push(`${at}: reviewed/published records need authoring.reviewedBy and reviewedOn`);
    if (
      r.clinicalNotes?.length &&
      r.contentStatus !== "reviewed" &&
      r.contentStatus !== "published"
    )
      problems.push(`${at}: clinical notes require reviewed content`);
    for (const s of r.sourceIds) if (!SOURCES[s]) problems.push(`${at}: unknown source "${s}"`);
    for (const id of r.regionIds)
      if (!regionIds.has(id)) problems.push(`${at}: unknown region "${id}"`);

    // Geometry claims must match the dataset.
    if (conceptIds) {
      if (r.geometry === "dataset" && !conceptIds.has(r.id))
        problems.push(`${at}: claims dataset geometry but the id is not in the manifest`);
      if (r.geometry === "none" && conceptIds.has(r.id))
        problems.push(`${at}: claims no geometry but the dataset models it`);
    }
    if (r.geometry === "components") {
      if (!r.componentStructureIds?.length)
        problems.push(`${at}: geometry "components" needs componentStructureIds`);
      for (const c of r.componentStructureIds ?? [])
        if (!resolvable(c)) problems.push(`${at}: component "${c}" does not resolve`);
    }

    // Facts: only template sections for this type, and never empty.
    const allowed = new Set(TEMPLATES[r.type] ?? []);
    for (const [key, section] of Object.entries(r.facts ?? {})) {
      if (!allowed.has(key as never))
        problems.push(`${at}: section "${key}" is not part of the ${r.type} template`);
      if (!section || (!section.text?.trim() && !section.items?.some((i) => i.trim())))
        problems.push(`${at}: section "${key}" is empty`);
    }

    // Relationships must resolve to a record or a dataset concept.
    const relIds = new Set<string>();
    for (const rel of r.relationships ?? []) {
      if (relIds.has(rel.id)) problems.push(`${at}: duplicate relationship id "${rel.id}"`);
      relIds.add(rel.id);
      if (rel.targetStructureId === r.id)
        problems.push(`${at}: relationship "${rel.id}" targets itself`);
      if (!resolvable(rel.targetStructureId))
        problems.push(
          `${at}: relationship "${rel.id}" target "${rel.targetStructureId}" does not resolve`,
        );
      if (!rel.label.trim() || !rel.description.trim())
        problems.push(`${at}: relationship "${rel.id}" needs a label and description`);
      for (const s of rel.sourceIds)
        if (!SOURCES[s]) problems.push(`${at}: relationship "${rel.id}" has unknown source "${s}"`);
    }
  }
  return problems;
}
