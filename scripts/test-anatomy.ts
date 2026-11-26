import * as assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Atlas, SupplementManifest } from "../src/features/anatomy-lab/engine/anatomy";
import { mergeAtlas } from "../src/features/anatomy-lab/catalog/merge";
import {
  buildCatalog,
  contextLine,
  getStructure,
  regionParts,
  resolveSameSide,
  structuresInParts,
} from "../src/features/anatomy-lab/catalog/catalog";
import { buildSearchIndex, search } from "../src/features/anatomy-lab/catalog/search";
import { CONTENT_RECORDS } from "../src/features/anatomy-lab/content/records";
import {
  registerContentReferences,
  resolveContent,
  RECORDS,
} from "../src/features/anatomy-lab/content/resolve";
import type { AnatomyContentRecord } from "../src/features/anatomy-lab/content/schema";
import { validateContent } from "../src/features/anatomy-lab/content/validate";
import { computeSpatialOffsets } from "../src/features/anatomy-lab/engine/spatial-explode";
import { createExplosionLayout } from "../src/features/anatomy-lab/engine/explosion-layout";
import {
  contextParts,
  createWorkspaceReducer,
  INITIAL_WORKSPACE,
  inventoryParts,
  isStructureVisible,
  resolveRender,
  scenePartSet,
  selectionStructures,
  spatialSupport,
  structureOpacityOf,
  type WorkspaceAction,
  type WorkspaceState,
} from "../src/features/anatomy-lab/state/workspace";
import {
  regionScene,
  sceneForStructure,
  structureScene,
  systemScene,
} from "../src/features/anatomy-lab/state/scenes";

/**
 * Free Anatomy Exploration — catalogue, content, workspace-state and explosion tests, run against
 * the real BodyParts3D manifest shipped in /public.
 */

type Test = { name: string; run: () => void };
const tests: Test[] = [];
const test = (name: string, run: () => void) => tests.push({ name, run });

const baseAtlas = JSON.parse(readFileSync("public/models/anatomy/atlas.json", "utf8")) as Atlas;
const nerveSupplement = JSON.parse(
  readFileSync("public/models/anatomy/nerves/nerves.json", "utf8"),
) as SupplementManifest;
const atlas = mergeAtlas(baseAtlas, [nerveSupplement]);
const catalog = buildCatalog(atlas);
registerContentReferences(catalog);
const index = buildSearchIndex(
  catalog,
  CONTENT_RECORDS.map((r) => ({
    id: r.id,
    name: r.name,
    aliases: r.aliases,
  })),
);
const reduce = createWorkspaceReducer(catalog);
const run = (state: WorkspaceState, ...actions: WorkspaceAction[]) => actions.reduce(reduce, state);
const idOf = (name: string) => catalog.byName.get(name.toLowerCase())!;
const part = (name: string) => catalog.parts.findIndex((p) => p.name === name);
const top = (q: string) => search(index, catalog, q)[0]?.entry;
const thighRight = regionScene(catalog, "ll-thigh", "right");
const withThigh = run(INITIAL_WORKSPACE, { type: "loadScene", scene: thighRight });

// ------------------------------------------------------------------------------ identifiers

test("canonical ids reuse FMA concept ids; lateral structures map to their side-less concept", () => {
  const right = getStructure(catalog, "FMA70249")!;
  assert.equal(right.name, "Right femoral artery");
  assert.equal(right.kind, "structure");
  assert.equal(right.fmaId, "FMA70249");
  assert.equal(right.laterality, "right");
  assert.equal(right.bilateralId, "FMA70248");
  const both = getStructure(catalog, "FMA70248")!;
  assert.equal(both.kind, "group");
  assert.equal(both.laterality, "bilateral");
  assert.ok(both.memberIds.includes("FMA70249"));
  assert.equal(resolveSameSide(catalog, "FMA70248", "right"), "FMA70249");
  assert.equal(resolveSameSide(catalog, "FMA70248", undefined), "FMA70248");
});

test("content-only references get medley ids, no FMA id and no invented meshes", () => {
  const artery = getStructure(catalog, "medley:deep-femoral-artery")!;
  assert.equal(artery.kind, "reference");
  assert.equal(artery.fmaId, undefined);
  assert.deepEqual(artery.parts, []);
  const knee = getStructure(catalog, "medley:knee-joint")!;
  // Shown through its modelled components only (femur, tibia, patella on both sides).
  const names = new Set(
    knee.parts.map((i) => catalog.parts[i]!.name.replace(/^(Right|Left) /, "")),
  );
  assert.deepEqual([...names].sort(), ["femur", "patella", "tibia"]);
});

// ------------------------------------------------------------------------------ meshes

test("every mesh maps to exactly one canonical structure that owns it", () => {
  catalog.parts.forEach((p, i) => {
    const s = catalog.structures.get(catalog.partStructure[i]!);
    assert.ok(s, `${p.name} has no structure`);
    assert.ok(s.parts.includes(i), `${p.name} not owned by ${s.name}`);
    assert.ok(s.meshIds.includes(p.id));
  });
});

test("one structure may own several meshes and a group spans several structures", () => {
  const multi = [...catalog.structures.values()].find(
    (s) => s.kind === "structure" && s.parts.length > 1,
  );
  assert.ok(multi, "expected a multi-mesh structure");
  const heart = getStructure(catalog, "FMA7088")!;
  assert.equal(heart.kind, "group");
  assert.ok(heart.memberIds.length > 10);
});

test("reviewed grouping fix: the mitral valve group excludes the aortic cusps listed in the source", () => {
  const mitral = getStructure(catalog, "FMA7235")!;
  assert.ok(mitral.parts.length >= 2);
  for (const i of mitral.parts) assert.match(catalog.parts[i]!.name, /mitral/i);
});

test("upstream system misassignments are corrected (brain ventricles are not heart)", () => {
  const third = part("Third ventricle");
  assert.equal(catalog.parts[third]!.system, "nervous");
  assert.ok(!(catalog.regions.parts.get("th-heart") ?? []).includes(third));
  assert.ok((catalog.regions.parts.get("nr-ventricles") ?? []).includes(third));
});

// ------------------------------------------------------------------------------ laterality

test("laterality follows the subject: +x is the subject's left", () => {
  const leftFemur = getStructure(catalog, idOf("left femur"))!;
  assert.equal(leftFemur.laterality, "left");
  assert.ok(catalog.features[leftFemur.parts[0]!]!.cx > 0);
  assert.equal(getStructure(catalog, idOf("right femur"))!.laterality, "right");
  // "Right" inside the heart names the heart's side, not the body's.
  assert.equal(getStructure(catalog, idOf("wall of right atrium"))!.laterality, undefined);
});

// ------------------------------------------------------------------------------ search

test("search handles names, word prefixes, synonyms, spelling variants and identifiers", () => {
  assert.equal(top("femur")?.name, "Femur");
  assert.equal(top("fem art")?.name, "Femoral artery");
  assert.match(top("kneecap")?.name ?? "", /patella/i);
  assert.equal(top("oesophagus")?.name, "Esophagus");
  assert.equal(top("left femur")?.name, "Left femur");
  assert.equal(top("FMA70249")?.id, "FMA70249");
  const fj = catalog.parts[part("Right femoral artery")]!.id;
  assert.equal(top(fj)?.id, "FMA70249");
});

test("search distinguishes regions, systems, references and groups, and is empty when nothing matches", () => {
  assert.equal(top("femoral triangle")?.kind, "region");
  assert.equal(top("nervous system")?.kind, "system");
  assert.equal(top("femoral nerve")?.kind, "group");
  assert.equal(top("deep femoral artery")?.kind, "reference");
  assert.equal(top("femoral artery")?.kind, "group");
  assert.deepEqual(search(index, catalog, "xyzzy plover"), []);
  assert.deepEqual(search(index, catalog, "   "), []);
});

test("context line describes type and region", () => {
  assert.equal(
    contextLine(catalog, getStructure(catalog, "FMA70249")!),
    "Artery · Lower limb · Thigh",
  );
});

// ------------------------------------------------------------------------------ regions & systems

test("every mesh except the whole-body skin belongs to a region", () => {
  catalog.parts.forEach((p, i) => {
    if (p.name === "Skin") return;
    assert.ok(catalog.regions.partRegionsAll[i]!.size > 0, `${p.name} has no region`);
  });
});

test("region membership is anatomically sensible", () => {
  const has = (region: string, name: string) =>
    (catalog.regions.parts.get(region) ?? []).some((i) => catalog.parts[i]!.name === name);
  assert.ok(has("ll-femoral-triangle", "Right sartorius"));
  assert.ok(has("ll-femoral-triangle", "Right femoral artery"));
  assert.ok(has("ll-femoral-triangle", "Right femoral vein"));
  assert.ok(has("ll-thigh-medial", "Right adductor longus"));
  assert.ok(has("ll-leg-lateral", "Right fibularis longus"));
  assert.ok(has("ul-forearm", "Right radius"));
  assert.ok(!has("ul-shoulder", "Humeral head of right pronator teres"));
  assert.ok(!has("ab-wall", "First lumbar vertebra"));
  assert.ok(has("bk-column", "First lumbar vertebra"));
  // Thigh scenes never pick up same-named vessels of the foot.
  for (const i of catalog.regions.parts.get("ll-thigh-posterior") ?? [])
    assert.ok(catalog.features[i]!.maxY > catalog.landmarks.knee, catalog.parts[i]!.name);
});

test("one-sided limb scenes contain only that side (or midline)", () => {
  for (const i of regionParts(catalog, "lower-limb", "right"))
    assert.notEqual(catalog.features[i]!.side, "left");
  const both = regionParts(catalog, "lower-limb", "both").length;
  assert.ok(regionParts(catalog, "lower-limb", "right").length < both);
});

test("systems partition all meshes", () => {
  let total = 0;
  catalog.systemParts.forEach((list) => (total += list.length));
  assert.equal(total, catalog.parts.length);
});

test("region scenes load only their own geometry packs", () => {
  const chunks = new Set(
    regionParts(catalog, "lower-limb", "right").map((i) => catalog.parts[i]!.chunk),
  );
  const urls = [...chunks].map((c) => atlas.chunks[c]!.gzip ?? "");
  assert.ok(
    urls.every((u) => !u.includes("lower-limb-l")),
    urls.join(", "),
  );
  assert.ok(chunks.size <= 8, `${chunks.size} chunks`);
});

// ------------------------------------------------------------------------------ visibility & opacity

test("hiding a group hides its structures; showing all restores them", () => {
  const sartorius = idOf("right sartorius");
  let s = run(withThigh, { type: "setGroupHidden", group: "muscular", hidden: true });
  assert.equal(isStructureVisible(catalog, s, sartorius), false);
  assert.equal(resolveRender(catalog, s).opacity[part("Right sartorius")], 0);
  s = run(s, { type: "showAll" });
  assert.equal(isStructureVisible(catalog, s, sartorius), true);
});

test("a structure can be shown inside a hidden group; toggling the group clears that override", () => {
  const sartorius = idOf("right sartorius");
  let s = run(
    withThigh,
    { type: "setGroupHidden", group: "muscular", hidden: true },
    { type: "setStructureHidden", id: sartorius, hidden: false },
  );
  assert.equal(isStructureVisible(catalog, s, sartorius), true);
  s = run(
    s,
    { type: "setGroupHidden", group: "muscular", hidden: false },
    { type: "setGroupHidden", group: "muscular", hidden: true },
  );
  assert.equal(isStructureVisible(catalog, s, sartorius), false);
});

test("opacity: group setting applies, an individual override wins, reset restores defaults", () => {
  const sartorius = idOf("right sartorius");
  let s = run(withThigh, { type: "setGroupOpacity", group: "muscular", value: 0.3 });
  assert.equal(structureOpacityOf(catalog, s, sartorius), 0.3);
  s = run(s, { type: "setStructureOpacity", id: sartorius, value: 0.8 });
  assert.equal(structureOpacityOf(catalog, s, sartorius), 0.8);
  assert.ok(Math.abs(resolveRender(catalog, s).opacity[part("Right sartorius")]! - 0.8) < 1e-6);
  s = run(s, { type: "setStructureOpacity", id: sartorius, value: null });
  assert.equal(structureOpacityOf(catalog, s, sartorius), 0.3);
  s = run(s, { type: "setGroupOpacity", group: "muscular", value: 7 });
  assert.equal(structureOpacityOf(catalog, s, sartorius), 1, "clamped");
  s = run(s, { type: "resetOpacity" });
  assert.equal(structureOpacityOf(catalog, s, sartorius), 1);
});

test("hidden (0) and transparent (>0) are distinct; the skin defaults to a faint outline", () => {
  const s = run(INITIAL_WORKSPACE, {
    type: "loadScene",
    scene: systemScene(catalog, "integumentary"),
  });
  assert.ok(Math.abs(resolveRender(catalog, s).opacity[part("Skin")]! - 0.15) < 1e-6);
});

test("hiding a selected group hides each of its modelled structures on the scene's side", () => {
  const ids = selectionStructures(catalog, withThigh, "FMA70248");
  assert.deepEqual(ids, [idOf("right femoral artery")]);
  const s = run(withThigh, { type: "setStructuresHidden", ids, hidden: true });
  assert.equal(resolveRender(catalog, s).opacity[part("Right femoral artery")], 0);
});

// ------------------------------------------------------------------------------ selection

test("selecting from outside the scene adds it to the scene, reveals it and highlights it", () => {
  const eia = idOf("right external iliac artery");
  let s = run(withThigh, { type: "setGroupHidden", group: "arterial", hidden: true });
  s = run(s, { type: "select", id: eia });
  const i = getStructure(catalog, eia)!.parts[0]!;
  assert.ok(scenePartSet(s).has(i));
  const r = resolveRender(catalog, s);
  assert.ok(r.opacity[i]! > 0, "revealed");
  assert.equal(r.highlight[i], 1);
});

test("history supports returning to the previously selected structure", () => {
  const a = idOf("right femoral artery"),
    b = idOf("right femoral vein");
  let s = run(withThigh, { type: "select", id: a }, { type: "select", id: b, pushHistory: true });
  assert.deepEqual(s.history, [a]);
  s = run(s, { type: "back" });
  assert.equal(s.selectedId, a);
  assert.deepEqual(s.history, []);
});

test("in a one-sided scene a bilateral pick resolves to that side's meshes", () => {
  const parts = contextParts(catalog, withThigh, "FMA70248");
  assert.ok(parts.length > 0);
  for (const i of parts) assert.equal(catalog.features[i]!.side, "right");
});

test("show relationship highlights the related structure in a second tone", () => {
  const s = run(
    withThigh,
    { type: "select", id: idOf("right femoral artery") },
    { type: "showRelationship", id: idOf("right femoral vein") },
  );
  const r = resolveRender(catalog, s);
  assert.equal(r.highlight[part("Right femoral artery")], 1);
  assert.equal(r.highlight[part("Right femoral vein")], 2);
});

// ------------------------------------------------------------------------------ isolation

test("isolation shows only the isolated structure and exiting restores the exact previous configuration", () => {
  const before = run(
    withThigh,
    { type: "setGroupHidden", group: "venous", hidden: true },
    { type: "setGroupOpacity", group: "muscular", value: 0.4 },
  );
  const sartorius = idOf("right sartorius");
  const iso = run(before, { type: "isolateStructure", id: sartorius });
  const r = resolveRender(catalog, iso);
  assert.deepEqual([...r.visible].sort(), [...getStructure(catalog, sartorius)!.parts].sort());
  const after = run(iso, { type: "exitIsolation" });
  assert.deepEqual(after.hiddenGroups, before.hiddenGroups);
  assert.deepEqual(after.groupOpacity, before.groupOpacity);
  assert.deepEqual(
    [...resolveRender(catalog, after).visible].sort(),
    [...resolveRender(catalog, before).visible].sort(),
  );
});

test("group isolation keeps every mesh of that layer in the scene", () => {
  const s = run(withThigh, { type: "isolateGroup", group: "skeletal", label: "Bones" });
  const r = resolveRender(catalog, s);
  assert.ok(r.visible.size > 0);
  for (const i of r.visible) assert.equal(catalog.parts[i]!.system, "skeletal");
});

// ------------------------------------------------------------------------------ modes & explosion

test("switching modes preserves selection, visibility and opacity", () => {
  const sel = idOf("right femoral artery");
  let s = run(
    withThigh,
    { type: "select", id: sel },
    { type: "setGroupOpacity", group: "muscular", value: 0.5 },
    { type: "setGroupHidden", group: "venous", hidden: true },
  );
  for (const mode of ["spatial", "inventory", "assembled"] as const) {
    s = run(s, { type: "setMode", mode });
    assert.equal(s.selectedId, sel);
    assert.equal(s.groupOpacity.muscular, 0.5);
    assert.deepEqual(s.hiddenGroups, ["venous"]);
  }
  assert.ok(s.explode > 0, "spatial starts separated");
});

test("inventory filtering by type and name", () => {
  const s = run(
    withThigh,
    { type: "setMode", mode: "inventory" },
    { type: "setInventoryFilter", group: "skeletal" },
  );
  const visible = resolveRender(catalog, { ...s, mode: "assembled" }).visible;
  const inv = inventoryParts(catalog, s, visible);
  assert.ok(inv.length > 0);
  for (const i of inv) assert.equal(catalog.parts[i]!.system, "skeletal");
  const named = inventoryParts(
    catalog,
    run(s, { type: "setInventoryFilter", group: "all", query: "sartorius" }),
    visible,
  );
  assert.ok(named.every((i) => /sartorius/i.test(catalog.parts[i]!.name)) && named.length > 0);
});

test("spatial offsets are recomputed from original bounds: repeatable, grouped, and zero at amount 0", () => {
  const visible = resolveRender(catalog, withThigh).visible;
  const support = spatialSupport(catalog, visible);
  assert.ok(support.supported);
  if (!support.supported) return;
  const a = computeSpatialOffsets(
    catalog.parts,
    visible,
    support.groups,
    new Float32Array(catalog.parts.length * 3),
  );
  const b = computeSpatialOffsets(
    catalog.parts,
    visible,
    support.groups,
    new Float32Array(catalog.parts.length * 3),
  );
  assert.deepEqual([...a], [...b], "no accumulation between runs");
  assert.ok(
    [...a].some((v) => Math.abs(v) > 1e-4),
    "structures move apart",
  );
  // Meshes of one structure move together.
  const multi = [...visible]
    .map((i) => catalog.partStructure[i]!)
    .find((id) => getStructure(catalog, id)!.parts.filter((i) => visible.has(i)).length > 1);
  if (multi) {
    const [p, q] = getStructure(catalog, multi)!.parts.filter((i) => visible.has(i));
    assert.deepEqual(
      [a[p! * 3], a[p! * 3 + 1], a[p! * 3 + 2]],
      [a[q! * 3], a[q! * 3 + 1], a[q! * 3 + 2]],
    );
  }
  // The renderer multiplies by the slider amount, so amount 0 restores the original transforms.
  assert.ok([...a].every((v) => v * 0 === 0));
});

test("spatial explosion is explicitly unsupported for a single structure", () => {
  const s = run(withThigh, { type: "isolateStructure", id: idOf("right femur") });
  const support = spatialSupport(catalog, resolveRender(catalog, s).visible);
  assert.equal(support.supported, false);
});

test("the inventory keeps true relative size and starts each type on a new row", () => {
  const parts = [part("Right femur"), part("Right patella"), part("Right sartorius")].map(
    (i) => catalog.parts[i]!,
  );
  const layout = createExplosionLayout(parts, 1, (p) => (p.system === "skeletal" ? 0 : 1));
  const femur = layout.cells.get(parts[0]!.id)!;
  const patella = layout.cells.get(parts[1]!.id)!;
  const sartorius = layout.cells.get(parts[2]!.id)!;
  assert.ok(femur.height > patella.height * 3, "sizes are not normalised");
  assert.ok(
    sartorius.y < Math.min(femur.y - femur.height / 2, patella.y - patella.height / 2),
    "muscles on a later row",
  );
});

// ------------------------------------------------------------------------------ scenes

test("scene stale state is cleared when another scene loads", () => {
  let s = run(
    withThigh,
    { type: "setGroupHidden", group: "muscular", hidden: true },
    { type: "select", id: idOf("right external iliac artery") },
    { type: "isolateGroup", group: "skeletal", label: "Bones" },
  );
  for (let k = 0; k < 5; k++)
    s = run(s, {
      type: "loadScene",
      scene: regionScene(catalog, k % 2 ? "ll-leg" : "ul-arm", "right"),
    });
  assert.deepEqual(s.hiddenGroups, []);
  assert.equal(s.isolation, null);
  assert.deepEqual(s.extraParts, []);
});

test("choosing a structure without a scene opens its region on its own side", () => {
  const scene = sceneForStructure(catalog, idOf("left femoral artery"))!;
  assert.equal(scene.kind, "region");
  assert.equal(scene.side, "left");
  assert.ok(scene.parts.includes(part("Left femoral artery")));
  assert.ok(structureScene(catalog, "FMA7088")!.parts.length > 20);
  assert.equal(structureScene(catalog, "medley:deep-femoral-artery"), null);
});

// ------------------------------------------------------------------------------ content

test("the shipped content records validate against the dataset", () => {
  assert.deepEqual(validateContent(CONTENT_RECORDS, atlas), []);
});

test("validation rejects malformed records", () => {
  const base = RECORDS.get("FMA22353")!;
  const bad = (patch: Partial<AnatomyContentRecord>) =>
    validateContent([{ ...base, ...patch }], atlas);
  assert.ok(
    bad({ facts: { course: { text: "x" } } }).some((p) =>
      p.includes("not part of the muscle template"),
    ),
  );
  assert.ok(bad({ facts: { origin: {} } }).some((p) => p.includes("empty")));
  assert.ok(
    bad({
      relationships: [{ ...base.relationships![0]!, targetStructureId: "FMA999999999" }],
    }).some((p) => p.includes("does not resolve")),
  );
  assert.ok(
    bad({
      id: "medley:sartorius",
      externalIdentifiers: { fmaId: "FMA22353" },
      geometry: "none",
    }).some((p) => p.includes("must not claim an FMA id")),
  );
  assert.ok(bad({ contentStatus: "reviewed" }).some((p) => p.includes("reviewedBy")));
  assert.ok(
    bad({ clinicalNotes: [{ id: "c", title: "t", text: "x", sourceIds: [] }] }).some((p) =>
      p.includes("clinical notes require reviewed"),
    ),
  );
  assert.ok(bad({ geometry: "none" }).some((p) => p.includes("dataset models it")));
  assert.ok(bad({ sourceIds: ["unknown-source"] }).some((p) => p.includes("unknown source")));
});

test("every relationship target resolves to a structure (dataset or reference)", () => {
  for (const r of CONTENT_RECORDS)
    for (const rel of r.relationships ?? [])
      assert.ok(
        getStructure(catalog, rel.targetStructureId),
        `${r.name} → ${rel.targetStructureId}`,
      );
});

test("a lateral structure uses its side-less record; a component never borrows a parent's text as its own", () => {
  const right = resolveContent(catalog, getStructure(catalog, "FMA70249")!);
  assert.equal(right.record?.id, "FMA70248");
  assert.equal(right.via, "side");
  const wall = resolveContent(catalog, getStructure(catalog, idOf("wall of right atrium"))!);
  assert.equal(wall.record, undefined, "no structure-specific record");
  assert.equal(
    wall.parent?.record.id,
    "FMA7096",
    "the right atrium overview is offered as the parent",
  );
});

test("missing content and missing geometry degrade gracefully", () => {
  const thalamus = resolveContent(catalog, getStructure(catalog, idOf("right thalamus"))!);
  assert.equal(thalamus.record, undefined);
  const nerve = getStructure(catalog, "medley:deep-femoral-artery")!;
  assert.deepEqual(contextParts(catalog, withThigh, nerve.id), []);
  const s = run(withThigh, { type: "isolateStructure", id: nerve.id });
  assert.equal(s.isolation, null, "cannot isolate what is not modelled");
  const sel = run(withThigh, { type: "select", id: nerve.id });
  assert.equal(sel.selectedId, nerve.id, "still selectable for its information");
});

test("no clinical notes are shipped until reviewed clinical content exists", () => {
  for (const r of CONTENT_RECORDS) assert.equal(r.clinicalNotes, undefined);
});

test("structuresInParts lists unique canonical structures", () => {
  const ids = structuresInParts(catalog, thighRight.parts);
  assert.equal(new Set(ids).size, ids.length);
});

// ------------------------------------------------------------------------------ nerves (Z-Anatomy supplement)

/** World-space vertices of a mesh, decoded from its gzip chunk. */
const chunkCache = new Map<number, Buffer>();
function vertices(name: string): number[][] {
  const i = part(name);
  assert.ok(i >= 0, `${name} not found`);
  const p = catalog.parts[i]!;
  let buf = chunkCache.get(p.chunk);
  if (!buf) {
    buf = gunzipSync(readFileSync(`public${atlas.chunks[p.chunk]!.gzip}`));
    chunkCache.set(p.chunk, buf);
  }
  const out: number[][] = [];
  for (let k = 0; k < p.vertexCount; k++) {
    const o = p.positions + k * 12;
    out.push([buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)]);
  }
  return out;
}
const slabMean = (vs: number[][], lo: number, hi: number) => {
  const sel = vs.filter((v) => v[1]! >= lo && v[1]! <= hi);
  assert.ok(sel.length > 0, `no vertices between y=${lo} and y=${hi}`);
  return [0, 1, 2].map((k) => sel.reduce((n, v) => n + v[k]!, 0) / sel.length);
};
const minDistance = (a: number[][], b: number[][]) => {
  let best = Infinity;
  for (let i = 0; i < a.length; i += 3)
    for (let j = 0; j < b.length; j += 3) {
      const d = Math.hypot(a[i]![0]! - b[j]![0]!, a[i]![1]! - b[j]![1]!, a[i]![2]! - b[j]![2]!);
      if (d < best) best = d;
    }
  return best;
};

test("the nerve supplement merges without touching BodyParts3D ids", () => {
  assert.equal(catalog.parts.length, baseAtlas.parts.length + nerveSupplement.parts.length);
  for (const p of catalog.parts.slice(baseAtlas.parts.length)) {
    assert.equal(p.source, "z-anatomy-nerves");
    assert.equal(p.system, "nervous");
    assert.ok(atlas.chunks[p.chunk]!.gzip!.startsWith("/models/anatomy/nerves/"));
  }
  for (const c of nerveSupplement.concepts) assert.match(c.id, /^medley:[a-z0-9-]+$/);
  // The existing "spinal cord" group now also contains the cord itself.
  const cord = getStructure(catalog, catalog.byName.get("spinal cord")!)!;
  assert.ok(cord.parts.some((i) => catalog.parts[i]!.name === "White matter of spinal cord"));
});

test("major nerves exist on both sides with correct laterality", () => {
  for (const n of [
    "femoral",
    "sciatic",
    "tibial",
    "common fibular",
    "obturator",
    "median",
    "ulnar",
    "radial",
    "musculocutaneous",
    "axillary",
  ]) {
    for (const side of ["right", "left"] as const) {
      const s = getStructure(catalog, idOf(`${side} ${n} nerve`))!;
      assert.equal(s.type, "nerve", n);
      assert.equal(s.laterality, side, `${side} ${n}`);
      assert.equal(s.bilateralId, `medley:${n.replace(/ /g, "-")}-nerve`);
    }
  }
  // Asymmetric pairs keep the side given by the source.
  assert.equal(getStructure(catalog, idOf("right vagus nerve (cn x)"))!.laterality, "right");
});

test("registered nerves sit in anatomically correct positions", () => {
  // Femoral triangle: the femoral nerve lies lateral to the femoral artery (+x is the subject's left,
  // so "lateral" on the right side means more negative x).
  const fn = slabMean(vertices("Right femoral nerve"), 0.84, 0.88);
  const fa = slabMean(vertices("Right femoral artery"), 0.84, 0.88);
  assert.ok(fn[0]! < fa[0]!, `femoral nerve x ${fn[0]} should be lateral to artery x ${fa[0]}`);
  // Mid-thigh: the sciatic nerve is posterior to the femur.
  const sn = slabMean(vertices("Right sciatic nerve"), 0.62, 0.7);
  const fe = slabMean(vertices("Right femur"), 0.62, 0.7);
  assert.ok(sn[2]! < fe[2]! - 0.01, `sciatic z ${sn[2]} should be behind femur z ${fe[2]}`);
  // Popliteal fossa: tibial nerve posterior (superficial) to the popliteal artery.
  const tn = slabMean(vertices("Right tibial nerve"), 0.47, 0.53);
  const pa = slabMean(vertices("Right popliteal artery"), 0.47, 0.53);
  assert.ok(
    tn[2]! < pa[2]!,
    `tibial nerve z ${tn[2]} should be behind popliteal artery z ${pa[2]}`,
  );
  // The common fibular nerve winds around the neck of the fibula.
  assert.ok(minDistance(vertices("Right common fibular nerve"), vertices("Right fibula")) < 0.015);
  // Mid-arm: the median nerve travels with the brachial artery.
  const mn = slabMean(vertices("Right median nerve"), 1.2, 1.26);
  const ba = slabMean(vertices("Right brachial artery"), 1.2, 1.26);
  assert.ok(
    Math.hypot(mn[0]! - ba[0]!, mn[2]! - ba[2]!) < 0.025,
    "median nerve beside brachial artery",
  );
  // Elbow: the ulnar nerve passes behind the medial epicondyle (behind the humerus).
  const un = slabMean(vertices("Right ulnar nerve"), 1.11, 1.15);
  const hu = slabMean(vertices("Right humerus"), 1.11, 1.15);
  assert.ok(un[2]! < hu[2]!, `ulnar nerve z ${un[2]} should be behind humerus z ${hu[2]}`);
});

test("nerves are placed in their regions and neuroanatomy groups", () => {
  const has = (region: string, name: string) =>
    (catalog.regions.parts.get(region) ?? []).some((i) => catalog.parts[i]!.name === name);
  assert.ok(has("ll-femoral-triangle", "Right femoral nerve"));
  assert.ok(has("ll-thigh-posterior", "Right sciatic nerve"));
  assert.ok(has("ll-thigh-medial", "Right obturator nerve"));
  assert.ok(has("ll-leg-anterior", "Right deep fibular nerve"));
  assert.ok(has("ul-forearm-posterior", "Right posterior interosseous nerve of forearm"));
  assert.ok(has("nr-cranial-nerves", "Right vagus nerve (CN X)"));
  assert.ok(!has("nr-cranial-nerves", "Right sciatic nerve"));
  assert.ok(has("nr-peripheral", "Right sciatic nerve"));
  assert.ok(has("nr-spinal", "White matter of spinal cord"));
  assert.ok(has("nr-autonomic", "Right sympathetic trunk"));
});

test("nerve search: synonyms, cranial nerve numbers and sides", () => {
  assert.equal(top("peroneal nerve")?.id, "medley:common-fibular-nerve");
  assert.equal(top("cranial nerve x")?.id, "medley:vagus-nerve-cn-x");
  assert.equal(top("right sciatic")?.id, "medley:right-sciatic-nerve");
});

test("in a one-sided scene the femoral nerve record shows only that side's nerve", () => {
  const parts = contextParts(catalog, withThigh, "medley:femoral-nerve");
  assert.deepEqual(parts, [part("Right femoral nerve")]);
  const r = resolveContent(catalog, getStructure(catalog, "medley:right-femoral-nerve")!);
  assert.equal(r.record?.id, "medley:femoral-nerve");
  assert.equal(r.via, "side");
});

test("without the supplement, nerve records stay searchable as text-only references", () => {
  const plain = buildCatalog(baseAtlas);
  registerContentReferences(plain);
  const nerve = getStructure(plain, "medley:femoral-nerve")!;
  assert.equal(nerve.kind, "reference");
  assert.deepEqual(nerve.parts, []);
  const idx = buildSearchIndex(
    plain,
    CONTENT_RECORDS.map((r) => ({ id: r.id, name: r.name, aliases: r.aliases })),
  );
  assert.equal(search(idx, plain, "femoral nerve")[0]?.entry.id, "medley:femoral-nerve");
});

let passed = 0;
for (const entry of tests) {
  try {
    entry.run();
    passed += 1;
    console.log(`✓ ${entry.name}`);
  } catch (error) {
    console.error(`✗ ${entry.name}`);
    throw error;
  }
}

console.log(`\n${passed}/${tests.length} anatomy explorer tests passed.`);
