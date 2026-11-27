import * as assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Atlas, SupplementManifest } from "../src/features/anatomy-lab/engine/anatomy";
import { mergeAtlas } from "../src/features/anatomy-lab/catalog/merge";
import { buildCatalog, getStructure } from "../src/features/anatomy-lab/catalog/catalog";
import { registerContentReferences, RECORDS } from "../src/features/anatomy-lab/content/resolve";
import {
  createWorkspaceReducer,
  INITIAL_WORKSPACE,
  resolveRender,
  scenePartSet,
  type WorkspaceState,
} from "../src/features/anatomy-lab/state/workspace";
import { FEMORAL_TRIANGLE_MODULE as M } from "../src/features/anatomy-lab/pathways/content/femoral-triangle";
import {
  findModule,
  findPathway,
  isPathwayAvailable,
  LOWER_LIMB,
  nextModule,
  PATHWAYS,
} from "../src/features/anatomy-lab/pathways/content/catalogue";
import {
  RIGHT_ANCHORS,
  RIGHT_LANDMARKS,
} from "../src/features/anatomy-lab/pathways/content/anchors";
import { PATHWAY_SOURCES } from "../src/features/anatomy-lab/pathways/content/sources";
import { DIAGRAMS } from "../src/features/anatomy-lab/pathways/diagrams";
import { validateModule, validatePathway } from "../src/features/anatomy-lab/pathways/editorial";
import {
  attemptReducer,
  canCheck,
  canReveal,
  completedBy,
  initialAttempt,
  type AttemptAction,
  type AttemptState,
} from "../src/features/anatomy-lab/pathways/engine/lifecycle";
import {
  emptyResponse,
  normaliseAnswer,
  solutionOf,
  validate,
  type Response,
} from "../src/features/anatomy-lab/pathways/engine/validate";
import type {
  ActivityDef,
  ValidationContext,
} from "../src/features/anatomy-lab/pathways/engine/types";
import {
  angleToView,
  isWithinView,
  nearestView,
  quaternionForView,
  viewDirection,
} from "../src/features/anatomy-lab/pathways/engine/camera";
import {
  completeStep,
  emptyModule,
  isModuleAvailable,
  moduleStatus,
  pathwaySummary,
  requiredSteps,
  resetModule,
  resumeTarget,
  stageStatus,
  type ModuleProgress,
  type PathwayProgress,
} from "../src/features/anatomy-lab/pathways/progress/model";
import {
  compareVersion,
  mergeDocs,
  mergeModule,
} from "../src/features/anatomy-lab/pathways/progress/merge";
import { migrateModule, parseDoc } from "../src/features/anatomy-lab/pathways/progress/migrate";
import {
  recordDraft,
  recordPosition,
  recordReset,
  recordStep,
} from "../src/features/anatomy-lab/pathways/progress/actions";
import {
  ProgressStore,
  type RemoteProgress,
} from "../src/features/anatomy-lab/pathways/progress/store";
import {
  configureScene,
  guidedLabelSpecs,
  lessonScene,
  markerSpecs,
  matchesStructure,
  moduleChunks,
  sideParts,
  sideStructures,
} from "../src/features/anatomy-lab/pathways/scene-config";
import { requiredStructures, viewPolicy } from "../src/features/anatomy-lab/pathways/session";
import { STAGES, type ModuleDef, type StepDef } from "../src/features/anatomy-lab/pathways/schema";
import { anchorNeeds } from "../src/features/anatomy-lab/pathways/anchor-needs";
import { anchorComputer } from "./anatomy-pathways/anchor-lib";

/**
 * Guided Anatomy Pathways — content, engine, progress and renderer-adapter tests, run against the
 * real BodyParts3D manifest and Z-Anatomy nerve supplement shipped in /public.
 */

type Test = { name: string; run: () => void | Promise<void> };
const tests: Test[] = [];
const test = (name: string, run: () => void | Promise<void>) => tests.push({ name, run });

const baseAtlas = JSON.parse(readFileSync("public/models/anatomy/atlas.json", "utf8")) as Atlas;
const nerves = JSON.parse(
  readFileSync("public/models/anatomy/nerves/nerves.json", "utf8"),
) as SupplementManifest;
const atlas = mergeAtlas(baseAtlas, [nerves]);
const catalog = buildCatalog(atlas);
registerContentReferences(catalog);
const reduce = createWorkspaceReducer(catalog);
const ctx: ValidationContext = {
  matchesStructure: matchesStructure(catalog, "right"),
  side: "right",
};
const allSteps = M.stages.flatMap((s) => s.steps.map((step) => ({ stage: s.key, step })));
const step = (id: string): StepDef => allSteps.find((s) => s.step.id === id)!.step;
const T0 = "2026-11-01T10:00:00.000Z";
const T1 = "2026-11-02T10:00:00.000Z";
const T2 = "2026-11-03T10:00:00.000Z";
const T3 = "2026-11-04T10:00:00.000Z";
const run = (def: ActivityDef, ...actions: AttemptAction[]): AttemptState => {
  const r = attemptReducer(def, ctx);
  return actions.reduce(r, initialAttempt(def));
};
const respond = (response: Response): AttemptAction => ({ type: "respond", response });
const ownId = (name: string) => catalog.byName.get(name.toLowerCase())!;

// ------------------------------------------------------------------------------ geometry helpers

const chunkCache = new Map<number, Buffer>();
function vertices(ownStructureId: string): number[][] {
  const out: number[][] = [];
  for (const i of getStructure(catalog, ownStructureId)!.parts) {
    const p = catalog.parts[i]!;
    let buf = chunkCache.get(p.chunk);
    if (!buf) {
      buf = gunzipSync(readFileSync(`public${atlas.chunks[p.chunk]!.gzip}`));
      chunkCache.set(p.chunk, buf);
    }
    for (let k = 0; k < p.vertexCount; k++) {
      const o = p.positions + k * 12;
      out.push([buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)]);
    }
  }
  return out;
}
const nearest = (vs: number[][], p: readonly number[]) =>
  Math.min(...vs.map((v) => Math.hypot(v[0]! - p[0]!, v[1]! - p[1]!, v[2]! - p[2]!)));
const slabX = (vs: number[][], lo: number, hi: number) => {
  const sel = vs.filter((v) => v[1]! >= lo && v[1]! <= hi);
  assert.ok(sel.length, `no vertices in [${lo}, ${hi}]`);
  return sel.reduce((n, v) => n + v[0]!, 0) / sel.length;
};
const slabZ = (vs: number[][], lo: number, hi: number) => {
  const sel = vs.filter((v) => v[1]! >= lo && v[1]! <= hi);
  return sel.reduce((n, v) => n + v[2]!, 0) / sel.length;
};

// ============================================================================== content

test("the catalogue lists all seven pathway categories; only Lower Limb is available", () => {
  assert.deepEqual(PATHWAYS.map((p) => p.category).sort(), [
    "abdomen-pelvis",
    "back",
    "head-neck",
    "lower-limb",
    "neuroanatomy",
    "thorax",
    "upper-limb",
  ]);
  assert.deepEqual(
    PATHWAYS.filter(isPathwayAvailable).map((p) => p.id),
    ["lower-limb"],
  );
  for (const p of PATHWAYS.filter((x) => !isPathwayAvailable(x))) {
    assert.equal(p.status, "planned");
    assert.equal(p.modules.length, 0, "planned pathways must not contain placeholder lessons");
  }
});

test("Lower Limb has the seven-module sequence; only the pilot is authored", () => {
  assert.deepEqual(
    LOWER_LIMB.modules.map((m) => m.id),
    [
      "gluteal-posterior-thigh",
      "femoral-triangle",
      "adductor-canal-medial-thigh",
      "hip-joint",
      "popliteal-fossa-knee",
      "leg-compartments",
      "ankle-foot",
    ],
  );
  assert.equal(findModule("lower-limb", "femoral-triangle"), M);
  assert.equal(findModule("lower-limb", "hip-joint"), undefined);
  assert.equal(nextModule("lower-limb", "femoral-triangle"), undefined);
  assert.equal(findPathway("nope"), undefined);
});

test("the pilot module passes editorial validation with real catalogue resolution", () => {
  const report = validateModule(M, {
    hasStructure: (id) => sideParts(catalog, id, "right").length > 0,
    hasRecordSection: (id, sec) =>
      !!(RECORDS.get(id)?.facts as Record<string, unknown> | undefined)?.[sec],
  });
  assert.deepEqual(report.errors, [], JSON.stringify(report.errors, null, 2));
  assert.deepEqual(
    report.issues.filter((i) => i.level === "warning"),
    [],
    JSON.stringify(report.issues, null, 2),
  );
  assert.equal(report.comprehensive, true);
  // Not publishable until medical review, reviewed sources and reviewed diagrams exist.
  assert.equal(report.publishable, false);
  assert.ok(report.blockers.some((b) => /Medical review/.test(b)));
  assert.equal(M.status, "draft", "the pilot must stay draft until it is publishable");
  assert.equal(validatePathway(LOWER_LIMB).issues.length, 0);
});

test("the module has 3–8 objectives, four stages, and every objective is taught and tested", () => {
  assert.ok(M.objectives.length >= 3 && M.objectives.length <= 8);
  assert.deepEqual(
    M.stages.map((s) => s.key),
    STAGES,
  );
  for (const o of M.objectives) {
    assert.ok(
      M.stages[0]!.steps.some((s) => s.objectiveIds.includes(o.id)),
      `${o.id} taught`,
    );
  }
  const test = M.stages.find((s) => s.key === "test")!.steps;
  assert.ok(test.length >= 5 && test.length <= 12);
  // Discover covers the six required units A–F.
  const units = new Set(M.stages[0]!.steps.map((s) => s.unit?.[0]));
  assert.deepEqual([...units].sort(), ["A", "B", "C", "D", "E", "F"]);
});

test("Interact uses at least three distinct interactive types and no conventional MCQs", () => {
  const types = new Set(
    M.stages.find((s) => s.key === "interact")!.steps.map((s) => s.activity.template),
  );
  assert.ok(types.size >= 3);
  assert.ok(!types.has("single_choice") && !types.has("multi_choice"));
  for (const t of [
    "unlabel_3d",
    "assemble_scene",
    "order_items",
    "categorize_items",
    "match_pairs",
    "identify_3d",
    "orientation_challenge",
    "label_anchors",
  ])
    assert.ok(types.has(t as never), `interact includes ${t}`);
});

test("Test Yourself varies formats and never leaks answers before submission", () => {
  const test = M.stages.find((s) => s.key === "test")!.steps;
  assert.ok(new Set(test.map((s) => s.activity.template)).size >= 6);
  for (const s of test) {
    assert.equal(s.activity.completion, "submitted", s.id);
    assert.ok(
      s.neutralTitle && !/artery|vein|nerve|sartorius|adductor|canal/i.test(s.neutralTitle),
      s.id,
    );
    assert.ok(s.reviewStepId, `${s.id} links to a learning step`);
    if (s.visual.kind === "scene") assert.equal(s.visual.scene.labels, "none", s.id);
    else assert.equal(s.visual.labels, false, s.id);
  }
});

test("editorial validation rejects leaks, broken answers and false publication claims", () => {
  const clone = (): ModuleDef => JSON.parse(JSON.stringify(M));
  const leak = clone();
  const target = leak.stages[3]!.steps.find((s) => s.id === "t-medial-boundary")!;
  if (target.visual.kind === "scene")
    target.visual.scene = {
      ...target.visual.scene,
      labels: "guided",
      guidedLabels: [{ id: "FMA22441" }],
    };
  const r1 = validateModule(leak);
  assert.ok(r1.errors.some((e) => /labels "none"/.test(e.message)));
  assert.ok(r1.errors.some((e) => /gives the answer away/.test(e.message)));

  const broken = clone();
  const sc = broken.stages[0]!.steps.find((s) => s.id === "d-orient-check")!;
  (sc.activity as { correct: string }).correct = "missing";
  assert.ok(
    validateModule(broken).errors.some((e) => /Correct option does not exist/.test(e.message)),
  );

  const published = clone();
  published.status = "published";
  assert.ok(validateModule(published).errors.some((e) => /Marked published/.test(e.message)));

  const missing = clone();
  missing.coverage["lymphatic-drainage"] = { status: "unavailable", essential: true, reason: "x" };
  assert.equal(validateModule(missing).comprehensive, false);

  const order = clone();
  const o = order.stages[0]!.steps.find((s) => s.id === "d-contents-order")!.activity as {
    initialOrder: string[];
    correctOrder: string[];
  };
  o.initialOrder = [...o.correctOrder];
  assert.ok(validateModule(order).errors.some((e) => /already be correct/.test(e.message)));
});

test("sources are traceable with licences; diagrams are original, documented drafts", () => {
  for (const id of M.sourceIds) {
    const s = PATHWAY_SOURCES[id]!;
    assert.ok(s.title && s.author && s.license && s.usage, id);
    assert.equal(s.reviewStatus, "unreviewed", "no source is claimed as reviewed");
  }
  for (const d of DIAGRAMS.values()) {
    assert.equal(d.status, "draft");
    assert.match(d.rights, /Original schematic drawn for Medley/);
    assert.ok(d.sourceIds.every((s) => PATHWAY_SOURCES[s]));
    const ids = d.shapes.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, `${d.id} shape ids unique`);
    // Screen-reader descriptions never name a selectable answer region.
    for (const s of d.shapes.filter((x) => x.role === "region" && x.label))
      assert.ok(
        !d.description.toLowerCase().includes(s.label!.toLowerCase()),
        `${d.id}: ${s.label}`,
      );
  }
});

// ============================================================================== assets

test("every lesson structure resolves to right-side geometry in the shipped dataset", () => {
  for (const id of M.sceneStructures) {
    const parts = sideParts(catalog, id, "right");
    assert.ok(parts.length > 0, `${id} has geometry`);
    for (const i of parts)
      assert.ok(
        ["right", "midline"].includes(catalog.features[i]!.side),
        `${id} stays on the right`,
      );
  }
  // Missing geometry is not invented.
  for (const name of [
    "inguinal ligament",
    "fascia lata",
    "femoral sheath",
    "femoral canal",
    "deep inguinal lymph node",
  ])
    assert.equal(catalog.byName.get(name), undefined, `${name} must not exist as geometry`);
});

test("anchors are real vertices of their own meshes, on the right side", () => {
  for (const a of Object.values(RIGHT_ANCHORS)) {
    assert.ok(
      sideStructures(catalog, a.structureId, "right").includes(a.meshStructureId),
      a.structureId,
    );
    const d = nearest(vertices(a.meshStructureId), a.point);
    assert.ok(d < 0.0005, `${a.structureId} anchor lies on its mesh (${(d * 1000).toFixed(2)} mm)`);
    assert.ok(a.point[0] < 0, "right side is −x");
  }
});

test("derived landmarks agree with the attachments that define them", () => {
  for (const lm of Object.values(RIGHT_LANDMARKS)) {
    assert.ok(nearest(vertices(lm.meshStructureId), lm.point) < 0.0005, lm.label);
    const muscle = vertices(lm.checkedAgainst);
    const top = muscle.reduce((a, b) => (b[1]! > a[1]! ? b : a));
    const d = Math.hypot(top[0]! - lm.point[0], top[1]! - lm.point[1], top[2]! - lm.point[2]);
    assert.ok(
      d < 0.012,
      `${lm.label} within 12 mm of its muscle's origin (${(d * 1000).toFixed(1)} mm)`,
    );
  }
});

test("the taught spatial facts hold in the 3D geometry", () => {
  const fn = vertices(ownId("right femoral nerve"));
  const fa = vertices(ownId("right femoral artery"));
  const fv = vertices(ownId("right femoral vein"));
  // Lateral is more negative x on the right side.
  for (const [lo, hi] of [
    [0.84, 0.88],
    [0.77, 0.79],
  ] as const) {
    assert.ok(slabX(fn, lo, hi) < slabX(fa, lo, hi), `nerve lateral to artery at y ${lo}`);
    assert.ok(slabX(fa, lo, hi) < slabX(fv, lo, hi), `artery lateral to vein at y ${lo}`);
  }
  // Near the apex the vein lies behind (posterior to) the artery.
  assert.ok(
    slabZ(fv, 0.7, 0.73) < slabZ(fa, 0.7, 0.73) - 0.005,
    "vein posterior to artery at the apex",
  );
  // The floor lies deep to the vessels.
  const pec = vertices(ownId("right pectineus"));
  assert.ok(slabZ(pec, 0.83, 0.87) < slabZ(fv, 0.83, 0.87), "pectineus deep to the femoral vein");
  const ilio = [...vertices(ownId("right iliacus")), ...vertices(ownId("right psoas major"))];
  assert.ok(slabZ(ilio, 0.83, 0.87) < slabZ(fa, 0.83, 0.87), "iliopsoas deep to the artery");
  // Floor order lateral → medial: iliopsoas, pectineus, adductor longus.
  const al = vertices(ownId("right adductor longus"));
  assert.ok(slabX(ilio, 0.85, 0.87) < slabX(pec, 0.85, 0.87));
  assert.ok(slabX(pec, 0.85, 0.87) < slabX(al, 0.85, 0.87));
  // Sartorius is lateral to adductor longus high in the triangle, and they converge at the apex.
  const sar = vertices(ownId("right sartorius"));
  assert.ok(slabX(sar, 0.85, 0.87) < slabX(al, 0.85, 0.87) - 0.06);
  assert.ok(
    Math.abs(slabX(sar, 0.75, 0.77) - slabX(al, 0.75, 0.77)) < 0.015,
    "borders meet at the apex",
  );
});

test("every label and marker sits on a readable, visible part of its structure in its view", () => {
  const ac = anchorComputer(atlas, catalog, M);
  let n = 0;
  for (const need of anchorNeeds(M))
    for (const id of need.ids) {
      const p = M.viewAnchors[need.key]?.[id];
      assert.ok(p, `${need.key}: ${id} has a view anchor`);
      const own = sideParts(catalog, id, "right").flatMap((i) => {
        const v = ac.geo.verts(i);
        const out: number[][] = [];
        for (let k = 0; k < v.length; k += 3) out.push([v[k]!, v[k + 1]!, v[k + 2]!]);
        return out;
      });
      assert.ok(nearest(own, p) < 0.0005, `${need.key}: ${id} anchor lies on its mesh`);
      assert.ok(
        ac.readable(need.scene, id, p),
        `${need.key}: ${id} anchor is front-most and uncrowded`,
      );
      n++;
    }
  assert.ok(n > 50);
  // The pectineus marker in the retrieval item no longer sits over the femoral vessels.
  const pec = M.viewAnchors["t-label-markers"]!["FMA22440"]!;
  const fa = vertices(ownId("right femoral artery"));
  const fv = vertices(ownId("right femoral vein"));
  const lateralOf = (vs: number[][]) =>
    Math.min(...vs.filter((v) => Math.abs(v[1]! - pec[1]) < 0.01).map((v) => v[0]!));
  assert.ok(
    pec[0] < Math.min(lateralOf(fa), lateralOf(fv)),
    "pectineus marker lateral to both vessels",
  );
});

test("the prefetch list is exactly the lesson scene's geometry packs", () => {
  const urls = atlas.chunks.map((c) => c.gzip);
  assert.deepEqual(M.prefetch, moduleChunks(catalog, M, urls));
});

// ============================================================================== renderer adapter

const lesson = lessonScene(catalog, M);
const loaded = reduce(INITIAL_WORKSPACE, { type: "loadScene", scene: lesson });

test("the lesson scene loads once; steps only reconfigure it", () => {
  assert.equal(lesson.kind, "lesson");
  assert.equal(lesson.side, "right");
  let s: WorkspaceState = loaded;
  const partsBefore = [...scenePartSet(s)].join();
  for (const { step: st } of allSteps) {
    if (st.visual.kind !== "scene") continue;
    s = reduce(s, { type: "configure", config: configureScene(catalog, M, st.visual.scene) });
    assert.equal(s.scene, lesson, "same scene object — no reload");
    assert.equal([...scenePartSet(s)].join(), partsBefore, "no geometry added or removed");
  }
});

test("a step configuration shows exactly its structures, with opacity and highlights", () => {
  const sc = step("d-layers-reveal");
  assert.equal(sc.activity.template, "guided_reveal");
  if (sc.activity.template !== "guided_reveal") return;
  const layer = sc.activity.layers[0]!.visual;
  assert.equal(layer.kind, "scene");
  if (layer.kind !== "scene") return;
  const s = reduce(loaded, { type: "configure", config: configureScene(catalog, M, layer.scene) });
  const r = resolveRender(catalog, s);
  const visibleStructures = new Set([...r.visible].map((i) => catalog.partStructure[i]!));
  const expected = new Set(layer.scene.show.flatMap((id) => sideStructures(catalog, id, "right")));
  assert.deepEqual([...visibleStructures].sort(), [...expected].sort());
  const skin = getStructure(catalog, "FMA7163")!.parts[0]!;
  assert.ok(Math.abs(r.opacity[skin]! - 0.3) < 1e-6, "skin translucent");
  const gsv = sideParts(catalog, "FMA21376", "right")[0]!;
  assert.equal(r.highlight[gsv], 2, "great saphenous vein highlighted (secondary)");
});

test("Explore → Return to Lesson restores the exact guided configuration", () => {
  const guided = reduce(loaded, {
    type: "configure",
    config: configureScene(catalog, M, {
      show: ["FMA22353", "FMA22441"],
      highlight: [{ id: "FMA22441", tone: "primary" }],
    }),
  });
  let explore = reduce(guided, { type: "showAll" });
  explore = reduce(explore, {
    type: "select",
    id: ownId("right femoral artery"),
    pushHistory: true,
  });
  explore = reduce(explore, { type: "isolateStructure", id: ownId("right femoral artery") });
  explore = reduce(explore, {
    type: "setStructureOpacity",
    id: ownId("right sartorius"),
    value: 0.2,
  });
  assert.notDeepEqual(explore, guided);
  const back = reduce(explore, { type: "restore", state: guided });
  assert.deepEqual(back, guided);
});

test("labels: lesson labels sit on verified anchors; markers carry numbers only", () => {
  const sc = step("d-contents-reveal");
  if (sc.activity.template !== "guided_reveal") throw new Error();
  const v = sc.activity.layers[2]!.visual;
  if (v.kind !== "scene") throw new Error();
  const labels = guidedLabelSpecs(catalog, M, v.scene);
  assert.deepEqual(
    labels.map((l) => l.text),
    ["Femoral nerve", "Femoral artery", "Femoral vein"],
  );
  assert.ok(labels.every((l) => l.at && l.parts.length));
  const markers = markerSpecs(catalog, M, ["FMA21185", "medley:femoral-nerve"]);
  assert.deepEqual(
    markers.map((m) => m.text),
    ["1", "2"],
  );
  assert.ok(
    markers.every((m) => m.tone === "marker" && !/femoral/i.test(m.text + (m.ariaLabel ?? ""))),
  );
  const lm = guidedLabelSpecs(catalog, M, {
    show: ["FMA16585"],
    labels: "guided",
    guidedLabels: [{ id: "FMA16585", landmark: "asis" }],
    camera: { view: "anterior" },
  })[0]!;
  assert.equal(lm.text, "Anterior superior iliac spine");
  assert.deepEqual(lm.at, [...RIGHT_LANDMARKS.asis.point]);
});

test("picks resolve to canonical ids: multi-mesh, bilateral groups and side-specific targets", () => {
  const match = matchesStructure(catalog, "right");
  assert.ok(match(ownId("right adductor longus"), "FMA22441"), "own → side-less group");
  assert.ok(
    match(ownId("right femoral nerve"), "medley:femoral-nerve"),
    "supplement nerve → group",
  );
  assert.ok(!match(ownId("right sartorius"), "FMA22441"));
  assert.ok(match("FMA22441", "FMA22441"));
  // The femoral triangle record (components) contains its boundary muscles.
  assert.ok(match(ownId("right sartorius"), "medley:femoral-triangle"));
});

// ============================================================================== engine

test("answer normalisation is deterministic and explicit (no fuzzy matching)", () => {
  assert.equal(normaliseAnswer("  The Sartorius! ", "right"), "sartorius");
  assert.equal(normaliseAnswer("Right sartorius", "right"), "sartorius");
  assert.equal(normaliseAnswer("Left sartorius", "right"), "left sartorius");
  assert.equal(normaliseAnswer("Tailor’s muscle"), "tailor's muscle");
  assert.equal(normaliseAnswer("Adductor   LONGUS"), "adductor longus");
  const def = step("i-unlabel-sartorius").activity;
  assert.equal(
    validate(def, { kind: "text", text: "sartorious" }, ctx).correct,
    false,
    "misspelling is not accepted",
  );
  assert.equal(validate(def, { kind: "text", text: "Sartorius muscle" }, ctx).correct, true);
  assert.equal(validate(def, { kind: "text", text: "tailors muscle" }, ctx).correct, true);
  const wrong = validate(def, { kind: "text", text: "rectus femoris" }, ctx);
  assert.equal(wrong.correct, false);
  assert.match(wrong.messages[0]!, /obliquely/);
});

test("identify_3d validates picks by canonical structure with specific feedback", () => {
  const def = step("d-contents-identify").activity;
  assert.ok(validate(def, { kind: "structure", id: ownId("right femoral vein") }, ctx).correct);
  const r = validate(def, { kind: "structure", id: ownId("right femoral artery") }, ctx);
  assert.equal(r.correct, false);
  assert.match(r.messages[0]!, /immediately medial/);
});

test("matching, classification, ordering, labels and assembly validate item by item", () => {
  const match = step("d-function-match").activity;
  if (match.template !== "match_pairs") throw new Error();
  const good = validate(match, { kind: "map", value: { ...match.answer } }, ctx);
  assert.ok(good.correct);
  const bad = validate(
    match,
    {
      kind: "map",
      value: { ...match.answer, saphenous: "thigh-skin", "anterior-cutaneous": "medial-leg" },
    },
    ctx,
  );
  assert.equal(bad.correct, false);
  assert.equal(bad.correctCount, 2);
  assert.equal(bad.items!["saphenous"], false);

  const cat = step("d-sheath-sort").activity;
  if (cat.template !== "categorize_items") throw new Error();
  const c = validate(cat, { kind: "map", value: { ...cat.answer, nerve: "inside" } }, ctx);
  assert.equal(c.correct, false);
  assert.ok(c.messages.some((m) => /iliac fascia/.test(m)));

  const ord = step("d-contents-order").activity;
  if (ord.template !== "order_items") throw new Error();
  assert.ok(
    validate(ord, { kind: "order", ids: ["nerve", "artery", "vein", "canal"] }, ctx).correct,
  );
  const o2 = validate(ord, { kind: "order", ids: ["artery", "nerve", "vein", "canal"] }, ctx);
  assert.equal(o2.correctCount, 2);

  const lab = step("i-label-contents").activity;
  if (lab.template !== "label_anchors") throw new Error();
  const dup = validate(
    lab,
    { kind: "map", value: { m1: "vein", m2: "vein", m3: "gsv", m4: "artery" } },
    ctx,
  );
  assert.equal(dup.correct, false);
  assert.ok(dup.messages.some((m) => /used twice/.test(m)));

  const asm = step("i-assemble-walls").activity;
  if (asm.template !== "assemble_scene") throw new Error();
  assert.ok(validate(asm, { kind: "set", ids: [...asm.required] }, ctx).correct);
  const extra = validate(asm, { kind: "set", ids: [...asm.required, "FMA22430"] }, ctx);
  assert.equal(extra.correct, false);
  assert.ok(extra.messages.some((m) => /Rectus femoris does not belong/.test(m)));
  const short = validate(asm, { kind: "set", ids: asm.required.slice(1) }, ctx);
  assert.ok(short.messages.some((m) => /Sartorius belongs/.test(m)));
});

test("every activity's own solution validates as correct (answers are internally consistent)", () => {
  const check = (where: string, def: ActivityDef) => {
    if (def.template === "clinical_case_chain") {
      for (const q of def.questions)
        check(`${where}/${q.id}`, { ...q, completion: def.completion });
      return;
    }
    const sol = solutionOf(def);
    if (sol) assert.ok(validate(def, sol, ctx).correct, where);
    const empty = emptyResponse(def);
    if (empty && def.template !== "order_items")
      assert.equal(validate(def, empty, ctx).correct, false, `${where} empty`);
    if (def.template === "order_items")
      assert.equal(validate(def, empty, ctx).correct, false, `${where} initial order`);
  };
  for (const { step: s } of allSteps) check(s.id, s.activity);
});

test("lifecycle: incorrect → hint → retry → correct completes once (idempotent)", () => {
  const def = step("d-orient-check").activity;
  const r = attemptReducer(def, ctx);
  let s = initialAttempt(def);
  assert.equal(canCheck(def, s), false, "cannot check an empty answer");
  s = r(s, respond({ kind: "choice", id: "right" }));
  s = r(s, { type: "check" });
  assert.equal(s.phase, "incorrect");
  assert.equal(s.firstAttemptCorrect, false);
  assert.match(s.result!.messages[0]!, /LEFT thigh/);
  assert.equal(s.complete, false);
  s = r(s, { type: "hint" });
  s = r(s, { type: "hint" });
  s = r(s, { type: "hint" });
  assert.equal(s.hintsShown, 2, "hints stop at the authored count");
  s = r(s, { type: "retry" });
  const before = r(s, respond({ kind: "choice", id: "left" }));
  const after = r(before, { type: "check" });
  assert.ok(completedBy(before, after), "completion event fires");
  assert.equal(after.correctIndependently, true);
  const again = r(after, { type: "check" });
  assert.equal(again, after, "re-checking a completed activity changes nothing");
  assert.equal(completedBy(after, r(after, { type: "confirm" })), false);
});

test("lifecycle: show solution needs an attempt, completes, and is distinguished from independence", () => {
  const def = step("d-bound-identify").activity;
  const r = attemptReducer(def, ctx);
  let s = initialAttempt(def);
  assert.equal(canReveal(def, s), false, "no solution before an attempt");
  s = r(s, { type: "reveal" });
  assert.equal(s.solutionShown, false);
  s = r(s, respond({ kind: "structure", id: ownId("right sartorius") }));
  s = r(s, { type: "check" });
  assert.ok(canReveal(def, s));
  s = r(s, { type: "reveal" });
  assert.equal(s.phase, "revealed");
  assert.equal(s.complete, true, "worked-solution review completes a practice step");
  assert.equal(s.correctIndependently, false);
  assert.deepEqual(s.response, { kind: "structure", id: "FMA22441" });
});

test("lifecycle: skip never completes; Test Yourself completes on submission even if wrong", () => {
  const def = step("d-orient-check").activity;
  const skipped = run(def, { type: "skip" });
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.complete, false);

  const t = step("t-outside-sheath").activity;
  const s = run(t, respond({ kind: "choice", id: "vein" }), { type: "check" });
  assert.equal(s.phase, "incorrect");
  assert.equal(s.complete, true);
  assert.equal(s.solutionShown, true, "the correct response is shown after submission");
  assert.equal(canReveal(t, s), false);
  // Retrying a missed item keeps completion and the first-attempt result.
  const retried = attemptReducer(t, ctx)(s, { type: "reset" });
  assert.equal(retried.complete, true);
  assert.equal(retried.firstAttemptCorrect, false);
  assert.equal(retried.phase, "answering");
});

test("lifecycle: camera tour, reveal and orientation complete only through their interactions", () => {
  const tour = step("d-orient-tour").activity;
  if (tour.template !== "guided_camera_step") throw new Error();
  let s = run(tour, { type: "confirm" });
  assert.equal(s.complete, false, "confirming before visiting every stop does not complete");
  s = run(tour, ...tour.stops.map((st) => ({ type: "visit", stopId: st.id }) as AttemptAction), {
    type: "confirm",
  });
  assert.equal(s.complete, true);

  const reveal = step("d-bound-reveal").activity;
  if (reveal.template !== "guided_reveal") throw new Error();
  const partial = run(reveal, { type: "revealLayer" });
  assert.equal(partial.complete, false);
  const full = run(reveal, ...reveal.layers.map(() => ({ type: "revealLayer" }) as AttemptAction));
  assert.equal(full.complete, true);

  const orient = step("d-orient-rotate").activity;
  assert.equal(run(orient, { type: "orientation", ok: false }).complete, false);
  assert.equal(run(orient, { type: "orientation", ok: true }).complete, true);
});

test("lifecycle: clinical case chains advance question by question", () => {
  const def = step("a-nerve-injury-case").activity;
  if (def.template !== "clinical_case_chain") throw new Error();
  const r = attemptReducer(def, ctx);
  let s = initialAttempt(def);
  s = r(s, { type: "nextPart" });
  assert.equal(s.part, 0, "cannot advance before answering");
  s = r(s, respond({ kind: "structure", id: ownId("right obturator nerve") }));
  s = r(s, { type: "check" });
  assert.equal(s.parts[0]!.phase, "incorrect");
  assert.match(s.parts[0]!.result!.messages[0]!, /adduction is normal/);
  s = r(s, respond({ kind: "structure", id: ownId("right femoral nerve") }));
  s = r(s, { type: "check" });
  s = r(s, { type: "nextPart" });
  assert.equal(s.part, 1);
  for (const q of def.questions.slice(1)) {
    s = r(s, respond(solutionOf({ ...q, completion: def.completion })!));
    s = r(s, { type: "check" });
    assert.equal(s.parts[s.part]!.phase, "correct", q.id);
    if (s.part < def.questions.length - 1) s = r(s, { type: "nextPart" });
  }
  assert.equal(s.complete, true);
});

test("orientation: camera direction maths and tolerances", () => {
  for (const v of ["anterior", "posterior", "left-lateral", "right-lateral"] as const) {
    const q = quaternionForView(v);
    assert.ok(angleToView(q, v) < 0.5, v);
    assert.equal(nearestView(q).view, v);
  }
  const medial = quaternionForView("left-lateral");
  assert.ok(isWithinView(medial, "left-lateral", 30));
  assert.ok(!isWithinView(medial, "anterior", 30));
  // Model space: the anterior view looks from +Z.
  const d = viewDirection(quaternionForView("anterior"));
  assert.ok(d[2] > 0.99);
  // ~20° off target is accepted at 30°, ~40° is not.
  const off = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [0, Math.sin(a / 2), 0, Math.cos(a / 2)] as [number, number, number, number];
  };
  assert.ok(isWithinView(off(20), "anterior", 30));
  assert.ok(!isWithinView(off(40), "anterior", 30));
});

// ============================================================================== session policy

test("view policy: identification hides names and Explore until answered", () => {
  const st = step("d-contents-identify");
  const sc = st.visual.kind === "scene" ? st.visual.scene : null;
  let a = initialAttempt(st.activity);
  let p = viewPolicy({
    stage: "discover",
    def: st.activity,
    attempt: a,
    scene: sc,
    mode: "guided",
  });
  assert.equal(p.selectionNames, false);
  assert.equal(p.hoverNames, false);
  assert.equal(p.picks, "activity");
  assert.equal(p.explore.allowed, false);
  a = run(st.activity, respond({ kind: "structure", id: ownId("right femoral vein") }), {
    type: "check",
  });
  p = viewPolicy({ stage: "discover", def: st.activity, attempt: a, scene: sc, mode: "guided" });
  assert.equal(p.resolved, true);
  assert.equal(p.selectionNames, true);
  assert.equal(p.explore.allowed, true);
  assert.equal(p.picks, "select");
});

test("view policy: Explore picks never reach the activity; camera counts only in guided mode", () => {
  const st = step("d-orient-rotate");
  const sc = st.visual.kind === "scene" ? st.visual.scene : null;
  const a = initialAttempt(st.activity);
  const guided = viewPolicy({
    stage: "discover",
    def: st.activity,
    attempt: a,
    scene: sc,
    mode: "guided",
  });
  assert.equal(guided.cameraCounts, true);
  const explore = viewPolicy({
    stage: "discover",
    def: st.activity,
    attempt: a,
    scene: sc,
    mode: "explore",
  });
  assert.equal(explore.cameraCounts, false);
  assert.equal(explore.picks, "explore");
  const id = step("d-bound-identify");
  const p = viewPolicy({
    stage: "discover",
    def: id.activity,
    attempt: initialAttempt(id.activity),
    scene: null,
    mode: "explore",
  });
  assert.equal(p.picks, "explore");
});

test("view policy: retrieval has no hints, labels or Explore before submission", () => {
  for (const st of M.stages.find((s) => s.key === "test")!.steps) {
    const sc = st.visual.kind === "scene" ? st.visual.scene : null;
    const p = viewPolicy({
      stage: "test",
      def: st.activity,
      attempt: initialAttempt(st.activity),
      scene: sc,
      mode: "guided",
    });
    assert.equal(p.hints, false, st.id);
    assert.equal(p.guidedLabels, false, st.id);
    assert.equal(p.selectionNames, false, st.id);
    assert.equal(p.explore.allowed, false, st.id);
    assert.equal(p.retrieval, true);
  }
});

test("missing geometry makes exactly the dependent steps unavailable (never silently completable)", () => {
  // The nerve supplement failed to load: the femoral nerve record has no meshes.
  const plain = buildCatalog(baseAtlas);
  registerContentReferences(plain);
  const missing = (id: string) =>
    requiredStructures(step(id)).filter((s) => sideParts(plain, s, "right").length === 0);
  assert.deepEqual(missing("d-contents-identify"), ["medley:femoral-nerve"]);
  assert.deepEqual(missing("d-contents-reveal"), ["medley:femoral-nerve"]);
  assert.ok(missing("a-nerve-injury-case").includes("medley:femoral-nerve"));
  assert.deepEqual(missing("d-bound-identify"), []);
  assert.deepEqual(missing("i-assemble-walls"), []);
  // Illustrative 3D only: answerable without the model.
  assert.deepEqual(requiredStructures(step("d-orient-check")), []);
  // With the supplement every required structure exists.
  for (const { step: st } of allSteps)
    for (const id of requiredStructures(st))
      assert.ok(sideParts(catalog, id, "right").length > 0, `${st.id}: ${id}`);
});

// ============================================================================== progress

const now = (t: string) => t;

test("step completion rolls up to stage and module; replay keeps the original time", () => {
  let mp = emptyModule(M);
  for (const stage of STAGES) {
    const req = requiredSteps(M, stage);
    for (const id of req.slice(0, -1)) mp = completeStep(M, mp, id, now(T0));
    assert.equal(stageStatus(M, mp, stage), req.length > 1 ? "in-progress" : "not-started");
    assert.equal(mp.completedStages[stage], undefined);
    mp = completeStep(M, mp, req[req.length - 1]!, now(T1));
    assert.equal(stageStatus(M, mp, stage), "completed");
  }
  assert.equal(mp.completedAt, T1);
  assert.equal(moduleStatus(M, mp), "completed");
  const replay = completeStep(M, mp, requiredSteps(M, "discover")[0]!, now(T2));
  assert.equal(replay, mp, "idempotent");
  assert.equal(completeStep(M, mp, "not-a-step", T2), mp);
});

test("optional steps never block completion; only explicit reset removes it", () => {
  const optional: ModuleDef = JSON.parse(JSON.stringify(M));
  optional.stages[0]!.steps[0]!.required = false;
  let mp = emptyModule(optional);
  for (const id of requiredSteps(optional, "discover")) mp = completeStep(optional, mp, id, T0);
  assert.ok(mp.completedStages.discover);
  const reset = resetModule(M, T1);
  assert.deepEqual(reset.completedSteps, {});
  assert.equal(reset.resetAt, T1);
});

test("pathway summary: counts available and completed modules; drafts never complete a pathway", () => {
  let mp = emptyModule(M);
  for (const st of STAGES) for (const id of requiredSteps(M, st)) mp = completeStep(M, mp, id, T0);
  const pp: PathwayProgress = {
    pathwayId: "lower-limb",
    contentVersion: "0.1.0",
    modules: { [M.id]: mp },
    updatedAt: T0,
  };
  const s = pathwaySummary(LOWER_LIMB, pp);
  assert.equal(s.availableModules, 1);
  assert.equal(s.completedModules, 1);
  assert.equal(s.plannedModules, 6);
  assert.equal(s.publishedModules, 0);
  assert.equal(s.pathwayComplete, false, "a draft-only pathway is never reported complete");
  assert.ok(isModuleAvailable(M));
});

test("resume: exact saved step; otherwise the first incomplete required step; stage entry", () => {
  assert.deepEqual(resumeTarget(M, undefined), { stage: "discover", stepId: "d-orient-tour" });
  let mp = emptyModule(M);
  mp = completeStep(M, mp, "d-orient-tour", T0);
  assert.deepEqual(resumeTarget(M, mp), { stage: "discover", stepId: "d-orient-rotate" });
  mp = { ...mp, position: { stage: "apply", stepId: "a-artery-vein", at: T1 } };
  assert.deepEqual(resumeTarget(M, mp), { stage: "apply", stepId: "a-artery-vein" });
  assert.deepEqual(resumeTarget(M, mp, "apply"), { stage: "apply", stepId: "a-artery-vein" });
  assert.deepEqual(resumeTarget(M, mp, "test"), { stage: "test", stepId: "t-medial-boundary" });
});

test("merge: union of completions, newest position, resets respected, idempotent and commutative", () => {
  const a: ModuleProgress = {
    ...emptyModule(M),
    completedSteps: { "d-orient-tour": T1, "d-orient-rotate": T1 },
    position: { stage: "discover", stepId: "d-orient-check", at: T1 },
  };
  const b: ModuleProgress = {
    ...emptyModule(M),
    completedSteps: { "d-orient-tour": T0, "i-unlabel-sartorius": T2 },
    position: { stage: "interact", stepId: "i-unlabel-adductor", at: T2 },
  };
  const m1 = mergeModule(a, b);
  assert.deepEqual(Object.keys(m1.completedSteps).sort(), [
    "d-orient-rotate",
    "d-orient-tour",
    "i-unlabel-sartorius",
  ]);
  assert.equal(m1.completedSteps["d-orient-tour"], T0, "earliest completion kept");
  assert.equal(m1.position!.stepId, "i-unlabel-adductor", "newest position wins");
  assert.deepEqual(mergeModule(b, a), m1, "commutative");
  assert.deepEqual(mergeModule(m1, m1), m1, "idempotent");

  // A reset on one device wins over older completions from another, not newer ones.
  const reset: ModuleProgress = { ...emptyModule(M), resetAt: T1 };
  const r = mergeModule(reset, b);
  assert.deepEqual(Object.keys(r.completedSteps), ["i-unlabel-sartorius"]);
  assert.equal(r.resetAt, T1);
  assert.equal(mergeModule(reset, a).position, undefined, "position from before the reset dropped");
});

test("migration: renamed steps map, removed steps drop, invalid resume moves to a valid step", () => {
  const v2: ModuleDef = JSON.parse(JSON.stringify(M));
  v2.version = "0.2.0";
  v2.stages[0]!.steps[1]!.id = "d-orient-rotate-v2";
  v2.stepIdMigrations = { "d-orient-rotate": "d-orient-rotate-v2" };
  const old: ModuleProgress = {
    ...emptyModule(M),
    completedSteps: { "d-orient-rotate": T0, "d-removed": T0, "d-orient-tour": T0 },
    completedStages: { interact: T0 },
    position: { stage: "discover", stepId: "d-removed", at: T1 },
    draft: { stepId: "d-orient-rotate", response: {}, at: T1 },
  };
  const out = migrateModule(v2, old, T2);
  assert.deepEqual(Object.keys(out.completedSteps).sort(), ["d-orient-rotate-v2", "d-orient-tour"]);
  assert.equal(out.completedStages.interact, T0, "earned stage completion preserved");
  assert.equal(out.position!.stage, "discover");
  assert.equal(
    out.position!.stepId,
    "d-orient-check",
    "nearest valid incomplete step in the same stage",
  );
  assert.equal(out.draft, undefined, "drafts for changed steps are discarded");
  assert.equal(out.contentVersion, "0.2.0");
  assert.ok(compareVersion("0.10.0", "0.9.2") > 0);
});

test("parsing untrusted stored progress drops malformed data", () => {
  const doc = parseDoc({
    pathways: {
      "lower-limb": {
        contentVersion: "0.1.0",
        updatedAt: T0,
        modules: {
          "femoral-triangle": {
            completedSteps: { "d-orient-tour": T0, "Bad Id": T0, "d-x": "not a date" },
            completedStages: { discover: T0, bogus: T0 },
            position: { stage: "nope", stepId: "d-orient-tour", at: T0 },
            score: 99,
          },
        },
      },
      "../evil": {},
    },
  });
  assert.deepEqual(Object.keys(doc.pathways), ["lower-limb"]);
  const mp = doc.pathways["lower-limb"]!.modules["femoral-triangle"]!;
  assert.deepEqual(Object.keys(mp.completedSteps), ["d-orient-tour"]);
  assert.deepEqual(Object.keys(mp.completedStages), ["discover"]);
  assert.equal(mp.position, undefined);
  assert.equal(
    (mp as unknown as Record<string, unknown>)["score"],
    undefined,
    "no scores are kept",
  );
});

test("progress actions: completion, position, draft and reset only change when meaningful", () => {
  const base: PathwayProgress = {
    pathwayId: "lower-limb",
    contentVersion: "0.1.0",
    modules: {},
    updatedAt: T0,
  };
  const p1 = recordStep(M, "d-orient-tour", T1)(base);
  assert.equal(p1.lastModuleId, M.id);
  assert.equal(recordStep(M, "d-orient-tour", T2)(p1), p1, "idempotent");
  const p2 = recordPosition(M, "discover", "d-orient-rotate", T1)(p1);
  assert.equal(recordPosition(M, "discover", "d-orient-rotate", T2)(p2), p2);
  const p3 = recordDraft(
    M,
    "d-layers-sort",
    { kind: "map", value: { iliopsoas: "floor" } },
    T1,
  )(p2);
  assert.ok(p3.modules[M.id]!.draft);
  const p4 = recordStep(M, "d-layers-sort", T2)(p3);
  assert.equal(p4.modules[M.id]!.draft, undefined, "draft cleared on completion");
  const p5 = recordReset(M, T3)(p4);
  assert.deepEqual(p5.modules[M.id]!.completedSteps, {});
});

// ------------------------------------------------------------------------------ store (with a fake server)

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}
(globalThis as unknown as { window: unknown }).window = { localStorage: new MemoryStorage() };
const storage = () =>
  (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window.localStorage;

class FakeServer implements RemoteProgress {
  rows: Record<string, PathwayProgress> = {};
  fail = false;
  saves = 0;
  async load() {
    if (this.fail) throw new Error("offline");
    return { pathways: JSON.parse(JSON.stringify(this.rows)) };
  }
  async save(id: string, progress: PathwayProgress) {
    if (this.fail) throw new Error("offline");
    this.saves++;
    const merged = this.rows[id]
      ? mergeDocs(
          { schema: 1, pathways: { [id]: this.rows[id]! } },
          { schema: 1, pathways: { [id]: progress } },
        ).pathways[id]!
      : progress;
    this.rows[id] = JSON.parse(JSON.stringify(merged));
    return { progress: merged };
  }
}

let clock = Date.parse(T0);
const tick = () => new Date((clock += 1000)).toISOString();

test("store: anonymous progress is saved on this device only", async () => {
  storage().data.clear();
  const store = new ProgressStore(new FakeServer(), tick);
  await store.open(null);
  store.update("lower-limb", recordStep(M, "d-orient-tour", tick()));
  assert.equal(store.getSnapshot().status.kind, "device");
  assert.ok(storage().getItem("medley.anatomy.pathways.v1:anon"));
});

test("store: sign-in merges device and account progress without loss or duplicates", async () => {
  storage().data.clear();
  const server = new FakeServer();
  // Account already has a step from another device.
  server.rows["lower-limb"] = recordStep(
    M,
    "d-orient-rotate",
    T1,
  )({ pathwayId: "lower-limb", contentVersion: "0.1.0", modules: {}, updatedAt: T1 });
  const anon = new ProgressStore(server, tick);
  await anon.open(null);
  anon.update("lower-limb", recordStep(M, "d-orient-tour", tick()));
  const store = new ProgressStore(server, tick);
  await store.open("user-1");
  const mp = store.get("lower-limb")!.modules[M.id]!;
  assert.deepEqual(Object.keys(mp.completedSteps).sort(), ["d-orient-rotate", "d-orient-tour"]);
  assert.deepEqual(Object.keys(server.rows["lower-limb"]!.modules[M.id]!.completedSteps).sort(), [
    "d-orient-rotate",
    "d-orient-tour",
  ]);
  assert.equal(store.getSnapshot().status.kind, "saved");
  assert.equal(
    storage().getItem("medley.anatomy.pathways.v1:anon"),
    null,
    "anonymous copy cleared after a confirmed save",
  );
});

test("store: save failure is reported honestly and recovers on retry", async () => {
  storage().data.clear();
  const server = new FakeServer();
  const store = new ProgressStore(server, tick);
  await store.open("user-2");
  server.fail = true;
  store.update("lower-limb", recordStep(M, "d-orient-tour", tick()));
  assert.equal(store.getSnapshot().status.kind, "pending", "not claimed as saved to the account");
  const failed = await store.flush();
  assert.equal(failed.kind, "error");
  assert.ok(
    JSON.parse(storage().getItem("medley.anatomy.pathways.v1:user-2")!).pathways["lower-limb"],
    "kept on device",
  );
  server.fail = false;
  const ok = await store.flush();
  assert.equal(ok.kind, "saved");
  assert.ok(server.rows["lower-limb"]!.modules[M.id]!.completedSteps["d-orient-tour"]);
});

test("store: unchanged updates do not trigger saves", async () => {
  storage().data.clear();
  const server = new FakeServer();
  const store = new ProgressStore(server, tick);
  await store.open("user-3");
  const t = tick();
  assert.equal(store.update("lower-limb", recordStep(M, "d-orient-tour", t)), true);
  await store.flush();
  const saves = server.saves;
  assert.equal(store.update("lower-limb", recordStep(M, "d-orient-tour", tick())), false);
  await store.flush();
  assert.equal(server.saves, saves);
});

// ------------------------------------------------------------------------------ run

void (async () => {
  let passed = 0;
  for (const entry of tests) {
    try {
      await entry.run();
      passed += 1;
      console.log(`✓ ${entry.name}`);
    } catch (error) {
      console.error(`✗ ${entry.name}`);
      throw error;
    }
  }
  console.log(`\n${passed} anatomy pathway tests passed`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
