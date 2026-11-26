import type { Atlas, Concept, SupplementManifest } from "../engine/anatomy";

/**
 * Merge separately licensed supplementary geometry (e.g. Z-Anatomy nerves) into the BodyParts3D
 * atlas. Supplement parts keep their own mesh ids and are tagged with `source`; their chunk indices
 * are offset past the base chunks. Concepts are appended unless their id already exists, so a
 * supplement can never redefine a BodyParts3D concept.
 */
export function mergeAtlas(base: Atlas, supplements: SupplementManifest[]): Atlas {
  if (!supplements.length) return base;
  const parts = [...base.parts];
  const chunks = [...base.chunks];
  const concepts: Concept[] = [...base.concepts];
  const conceptIds = new Set(base.concepts.map((c) => c.id));
  const partIds = new Set(base.parts.map((p) => p.id));
  let triangles = base.triangles;
  const info: NonNullable<Atlas["supplements"]> = [];
  for (const s of supplements) {
    const offset = chunks.length;
    chunks.push(...s.chunks);
    let added = 0;
    for (const p of s.parts) {
      if (partIds.has(p.id)) continue;
      partIds.add(p.id);
      parts.push({ ...p, chunk: p.chunk + offset, source: s.id });
      added++;
    }
    for (const c of s.concepts) {
      if (conceptIds.has(c.id)) continue;
      conceptIds.add(c.id);
      concepts.push(c);
    }
    for (const ext of s.extends ?? []) {
      const i = concepts.findIndex((c) => c.name.toLowerCase() === ext.conceptName.toLowerCase());
      const target = concepts[i];
      if (!target) continue;
      const add = ext.parts.filter((id) => partIds.has(id) && !target.elements.includes(id));
      concepts[i] = { ...target, elements: [...target.elements, ...add] };
    }
    triangles += s.triangles;
    const { id, title, license, licenseUrl, sourceUrl, attribution, registration } = s;
    info.push({
      id,
      title,
      license,
      licenseUrl,
      sourceUrl,
      attribution,
      parts: added,
      triangles: s.triangles,
      ...(registration ? { registration } : {}),
    });
  }
  return { ...base, parts, chunks, concepts, triangles, supplements: info };
}
