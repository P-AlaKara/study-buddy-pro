import * as assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  attemptReducer,
  canReveal,
  initialAttempt,
  type AttemptAction,
} from "../src/features/anatomy-lab/pathways/engine/lifecycle";
import {
  solutionOf,
  validate,
  type Response,
} from "../src/features/anatomy-lab/pathways/engine/validate";
import type {
  EngineActivity,
  MicroscopyActivityDef,
} from "../src/features/anatomy-lab/pathways/engine/types";
import {
  ACTIVITY_LIST,
  CONTENT,
  SEARCH_INDEX,
  SPECIMEN_LIST,
  VALIDATION_CONTEXT as ctx,
  annotationsOf,
  getActivity,
  getAnnotation,
  getSpecimen,
  independentPreparations,
  specimensOfTopic,
  TOPIC_LIST,
} from "../src/features/anatomy-lab/histology/content";
import {
  DERIVATIVES,
  HISTOLOGY_MEDIA_BASE,
} from "../src/features/anatomy-lab/histology/content/derivatives.gen";
import {
  bounds,
  centroid,
  frameToOriginal,
  frameToPixel,
  geometryIssues,
  hitGeometry,
  originalToFrame,
  pointInPolygon,
  reframe,
  type RegionGeometry,
} from "../src/features/anatomy-lab/histology/geometry";
import { rightsBlocker } from "../src/features/anatomy-lab/histology/licences";
import { attributionText, displayPolicy } from "../src/features/anatomy-lab/histology/policy";
import {
  buildPracticeSession,
  outcomeOf,
  practicePool,
  summarisePractice,
} from "../src/features/anatomy-lab/histology/practice";
import { searchIndex } from "../src/features/anatomy-lab/histology/search";
import {
  validateContent,
  type HistologyContent,
} from "../src/features/anatomy-lab/histology/validate";
import {
  clampPan,
  digitalZoom,
  fitViewport,
  focusBox,
  needsFullResolution,
  normalizedToScreen,
  screenToNormalized,
  zoomAt,
  zoomLimits,
} from "../src/features/anatomy-lab/histology/viewport";

/**
 * Histology Lab — content, geometry, viewport, engine, rights, search, practice and policy tests,
 * run against the real content. The image files themselves live in the Supabase "histology"
 * bucket; when the local build folder .histology-media/ exists, they are checked there too.
 */

type Test = { name: string; run: () => void };
const tests: Test[] = [];
const test = (name: string, run: () => void) => tests.push({ name, run });
const clone = (): HistologyContent => JSON.parse(JSON.stringify(CONTENT)) as HistologyContent;
const errorsOf = (c: HistologyContent) =>
  validateContent(c).errors.map((e) => `${e.where}: ${e.message}`);
const act = (id: string) => getActivity(id)!.def;
const run = (def: EngineActivity, ...actions: AttemptAction[]) =>
  actions.reduce(attemptReducer(def, ctx), initialAttempt(def));
const respond = (response: Response): AttemptAction => ({ type: "respond", response });
const point = (annotationId: string) => {
  const an = getAnnotation(annotationId)!;
  return { kind: "point" as const, ...an.label };
};

// ------------------------------------------------------------------------------ content

test("content: the real catalogue validates with no errors", () => {
  const r = validateContent(CONTENT);
  assert.deepEqual(
    r.errors.map((e) => `${e.where}: ${e.message}`),
    [],
  );
});

test("content: published ahead of review — review status is still tracked honestly", () => {
  const r = validateContent(CONTENT);
  assert.ok(TOPIC_LIST.every((t) => t.status === "published"));
  assert.ok(ACTIVITY_LIST.every((a) => a.status === "published"));
  assert.ok(
    CONTENT.annotations.every((a) => a.reviewStatus !== "reviewed"),
    "not marked reviewed",
  );
  assert.ok(r.unreviewed.some((x) => x.endsWith("annotations")));
});

test("content: every topic has an annotated reference specimen; epithelia keep ≥ 2 preparations", () => {
  assert.equal(TOPIC_LIST.length, 25);
  const groups = new Set(TOPIC_LIST.map((t) => t.groupId));
  for (const g of ["epithelium", "connective-tissue", "cartilage", "bone", "blood", "muscle"])
    assert.ok(groups.has(g), `${g} has no published topic`);
  for (const t of TOPIC_LIST) {
    const own = specimensOfTopic(t.id);
    assert.ok(
      own.some((s) => s.role === "reference" && s.primaryTopicId === t.id),
      t.id,
    );
    assert.ok(annotationsOf(own[0]!.id).length >= 3, `${t.id} reference has few annotations`);
    if (t.groupId === "epithelium")
      assert.ok(independentPreparations(t.id) >= 2, `${t.id} has one preparation`);
  }
});

test("content: no source image is used twice, and every topic has a practice item", () => {
  const assetIds = CONTENT.specimens.map((s) => s.assetId);
  assert.equal(new Set(assetIds).size, assetIds.length, "two specimens share one image");
  const sha = CONTENT.assets.map((a) => a.source.sha1);
  assert.equal(new Set(sha).size, sha.length, "the same original was ingested twice");
  for (const t of TOPIC_LIST)
    assert.ok(
      ACTIVITY_LIST.some((a) => a.practice && a.topicIds.includes(t.id)),
      `${t.id} has no practice activity`,
    );
});

test("content: every specimen is usable at runtime (rights verified, derivatives current)", () => {
  assert.equal(SPECIMEN_LIST.length, CONTENT.specimens.length);
  assert.equal(ACTIVITY_LIST.length, CONTENT.activities.length);
});

test("content: a specimen can serve several topics without a duplicate record", () => {
  const corpuscle = getSpecimen("hs-003")!;
  assert.deepEqual(corpuscle.topicIds, ["simple-squamous", "simple-cuboidal"]);
  assert.ok(specimensOfTopic("simple-cuboidal").some((s) => s.id === "hs-003"));
  assert.equal(CONTENT.specimens.filter((s) => s.assetId === corpuscle.assetId).length, 1);
});

// ------------------------------------------------------------------------------ validator

test("validator: duplicate ids, missing references and invalid polygons are errors", () => {
  const c = clone();
  c.specimens.push({ ...c.specimens[0]! });
  c.annotations[0]!.specimenId = "hs-999";
  (c.annotations[1]!.geometry as Extract<RegionGeometry, { kind: "polygon" }>).points = [
    [0.1, 0.1],
    [0.4, 0.4],
    [0.4, 0.1],
    [0.1, 0.4],
  ];
  const e = errorsOf(c);
  assert.ok(e.some((x) => x.includes("Duplicate id")));
  assert.ok(e.some((x) => x.includes("Unknown specimen hs-999")));
  assert.ok(e.some((x) => x.includes("cross")));
});

test("validator: image-version mismatch between annotation, asset and derivatives", () => {
  const c = clone();
  c.annotations.find((a) => a.specimenId === "hs-001")!.imageVersion = 2;
  assert.ok(errorsOf(c).some((x) => x.includes("Authored on image version 2")));
  const d = clone();
  d.assets.find((a) => a.id === "bcc-41681552782")!.version = 2;
  assert.ok(errorsOf(d).some((x) => x.includes("Derivatives are version 1")));
});

test("validator: media without verified, commercial rights blocks use", () => {
  const c = clone();
  const a = c.assets.find((x) => x.id === "wc-9fde19a7c7")!;
  a.licence = "CC-BY-NC-4.0";
  assert.ok(errorsOf(c).some((x) => x.includes("does not allow commercial use")));
  a.licence = "CC-BY-SA-2.0";
  a.rights.status = "pending";
  assert.ok(errorsOf(c).some((x) => x.includes("rights pending")));
  a.rights.status = "verified";
  a.attribution = "";
  assert.ok(errorsOf(c).some((x) => x.includes("attribution text missing")));
});

test("validator: review never gates publication, but rights still do", () => {
  const c = clone();
  for (const x of [...c.topics, ...c.specimens, ...c.annotations, ...c.activities])
    x.reviewStatus = "draft";
  assert.deepEqual(errorsOf(c), [], "unreviewed published content is valid");
  c.assets.find((a) => a.id === "wc-9fde19a7c7")!.rights.status = "pending";
  assert.ok(
    errorsOf(c).some((x) => x.includes("rights pending")),
    "the rights gate stays",
  );
});

test("validator: missing answer regions, feedback and invisible or unresolvable targets", () => {
  const c = clone();
  const loc = c.activities.find((a) => a.id === "cub-locate-lumen")!.def as Extract<
    MicroscopyActivityDef,
    { specimenId: string; accepted: string[] }
  >;
  loc.accepted = [];
  loc.explanation = "";
  // Cellular feature on a tissue-level specimen.
  c.specimens.find((s) => s.id === "hs-001")!.detail = "tissue";
  // An annotation of a feature not recorded as visible.
  c.specimens.find((s) => s.id === "hs-006")!.visibleFeatures = ["epithelium"];
  const e = errorsOf(c);
  assert.ok(e.some((x) => x.includes("No accepted regions")));
  assert.ok(e.some((x) => x.includes("No explanation")));
  assert.ok(e.some((x) => x.includes("cannot be resolved in hs-001")));
  assert.ok(e.some((x) => x.includes("is not recorded as visible in hs-006")));
});

test("validator: comparisons and activities must reference real, matching specimens", () => {
  const c = clone();
  c.comparisons[0]!.specimenB = "hs-002";
  c.activities.push({ ...c.activities[0]!, id: "ghost", specimenIds: ["hs-404"] });
  const e = errorsOf(c);
  assert.ok(e.some((x) => x.includes("Specimen B does not show topic B")));
  assert.ok(e.some((x) => x.includes("Unknown specimen hs-404")));
});

test("validator: answers in prompts and topic names in practice hints are leaks", () => {
  const c = clone();
  const d = c.activities.find((a) => a.id === "cub-identify-alt")!;
  d.def.prompt = "Is this simple cuboidal epithelium?";
  d.def.hints = ["It's simple cuboidal epithelium."];
  const e = errorsOf(c);
  assert.ok(e.some((x) => x.includes("prompt contains the answer")));
  assert.ok(e.some((x) => x.includes("hint names the tissue")));
});

// ------------------------------------------------------------------------------ geometry

const square: [number, number][] = [
  [0.2, 0.2],
  [0.6, 0.2],
  [0.6, 0.6],
  [0.2, 0.6],
];

test("geometry: point-in-polygon, including concave shapes", () => {
  assert.ok(pointInPolygon({ x: 0.4, y: 0.4 }, square));
  assert.ok(!pointInPolygon({ x: 0.7, y: 0.4 }, square));
  const c: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0.5, 0.4],
    [0, 1],
  ];
  assert.ok(!pointInPolygon({ x: 0.5, y: 0.8 }, c), "inside the notch is outside");
  assert.ok(pointInPolygon({ x: 0.2, y: 0.5 }, c));
});

test("geometry: tolerances are explicit, small and isotropic", () => {
  const p: RegionGeometry = { kind: "point", x: 0.5, y: 0.5, tolerance: 0.01 };
  const aspect = 0.5; // frame twice as wide as tall
  assert.ok(hitGeometry(p, { x: 0.509, y: 0.5 }, aspect));
  assert.ok(!hitGeometry(p, { x: 0.511, y: 0.5 }, aspect));
  // 0.018 of the height = 0.009 of the width when the frame is twice as wide as tall.
  assert.ok(hitGeometry(p, { x: 0.5, y: 0.518 }, aspect));
  assert.ok(!hitGeometry(p, { x: 0.5, y: 0.522 }, aspect));
  const poly: RegionGeometry = { kind: "polygon", points: square, tolerance: 0.01 };
  assert.ok(hitGeometry(poly, { x: 0.605, y: 0.4 }, 1));
  assert.ok(!hitGeometry({ kind: "polygon", points: square }, { x: 0.605, y: 0.4 }, 1));
  assert.ok(geometryIssues({ kind: "point", x: 0.5, y: 0.5, tolerance: 0 }).length > 0);
  assert.ok(geometryIssues({ kind: "polygon", points: square, tolerance: 0.05 }).length > 0);
  assert.ok(
    geometryIssues({
      kind: "polygon",
      points: [
        [0, 0],
        [1.2, 0],
        [1, 1],
      ],
    }).length > 0,
  );
});

test("geometry: crop transforms round-trip and reframe between asset versions", () => {
  const crop = { x: 294, y: 612, w: 1762, h: 1102 };
  const p = { x: 0.25, y: 0.75 };
  const o = frameToOriginal(p, crop);
  const back = originalToFrame(o, crop);
  assert.ok(Math.abs(back.x - p.x) < 1e-12 && Math.abs(back.y - p.y) < 1e-12);
  const full = { x: 0, y: 0, w: 2448, h: 2448 };
  const q = reframe(p, crop, full)!;
  assert.ok(Math.abs(q.x - (294 + 0.25 * 1762) / 2448) < 1e-12);
  assert.equal(reframe({ x: 0.01, y: 0.01 }, full, crop), null, "outside the new crop");
});

test("geometry: annotations stay aligned across thumbnail, preview and full derivatives", () => {
  for (const an of CONTENT.annotations) {
    const s = getSpecimen(an.specimenId)!;
    const d = DERIVATIVES[s.assetId]!;
    const c = centroid(an.geometry);
    const full = frameToPixel(c, d.full);
    for (const k of ["icon", "thumb", "preview"] as const) {
      const px = frameToPixel(c, d[k]);
      const scale = d[k].w / d.full.w;
      assert.ok(
        Math.abs(px.x - full.x * scale) < 1.5 && Math.abs(px.y - full.y * scale) < 1.5,
        an.id,
      );
    }
  }
});

// ------------------------------------------------------------------------------ viewport

test("viewport: fit centres the image; zoom keeps the point under the pointer fixed", () => {
  const image = { w: 3264, h: 1840 };
  const view = { w: 1200, h: 800 };
  const v = fitViewport(image, view);
  assert.ok(Math.abs(v.x + (image.w * v.scale) / 2 - 600) < 1e-6);
  assert.ok(Math.abs(digitalZoom(v, image, view) - 1) < 1e-9);
  const anchor = { x: 300, y: 260 };
  const before = screenToNormalized(v, image, anchor);
  const z = zoomAt(v, 2.5, anchor, zoomLimits(image, view));
  const after = screenToNormalized(z, image, anchor);
  assert.ok(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
  const s = normalizedToScreen(z, image, before);
  assert.ok(Math.abs(s.x - anchor.x) < 1e-6 && Math.abs(s.y - anchor.y) < 1e-6);
});

test("viewport: limits, pan clamping, focus and lazy full resolution", () => {
  const image = { w: 3264, h: 1840 };
  const view = { w: 1000, h: 700 };
  const lim = zoomLimits(image, view);
  const v = zoomAt(fitViewport(image, view), 1000, { x: 0, y: 0 }, lim);
  assert.equal(v.scale, lim.max, "never beyond MAX_PIXEL_ZOOM");
  const c = clampPan({ ...v, x: 99999, y: -99999 }, image, view);
  assert.ok(c.x <= view.w - 80 && c.y + image.h * c.scale >= 80, "image stays reachable");
  const box = { x0: 0.4, y0: 0.4, x1: 0.45, y1: 0.48 };
  const f = focusBox(box, image, view);
  const tl = normalizedToScreen(f, image, { x: box.x0, y: box.y0 });
  const br = normalizedToScreen(f, image, { x: box.x1, y: box.y1 });
  assert.ok(tl.x >= 0 && tl.y >= 0 && br.x <= view.w && br.y <= view.h, "focused box is in view");
  const preview = { w: 1600, h: 902 };
  assert.equal(needsFullResolution(fitViewport(image, view), image, preview, 2), false);
  assert.equal(needsFullResolution({ ...v, scale: 0.8 }, image, preview, 1), true);
});

// ------------------------------------------------------------------------------ engine

test("engine: micrograph regions — accepted, specific wrong feedback, misses, multiple regions", () => {
  const def = act("cub-locate-lumen");
  assert.equal(validate(def, point("hs-001-lumen-a"), ctx).correct, true);
  assert.equal(validate(def, point("hs-001-lumen-b"), ctx).correct, true, "either lumen");
  const wrong = validate(def, point("hs-001-basal"), ctx);
  assert.equal(wrong.correct, false);
  assert.match(wrong.messages[0]!, /basal side/);
  const miss = validate(def, { kind: "point", x: 0.98, y: 0.02 }, ctx);
  assert.equal(miss.correct, false);
  assert.match(miss.messages[0]!, /clear space/);
  // The numbered-region alternative is judged by id.
  assert.equal(validate(def, { kind: "region", id: "hs-001-lumen-b" }, ctx).correct, true);
  assert.equal(validate(def, { kind: "region", id: "hs-001-epith" }, ctx).correct, false);
});

test("engine: every locate task — each candidate's marker hits its own region only as intended", () => {
  for (const a of ACTIVITY_LIST) {
    const d = a.def;
    if (d.template !== "identify_image_region" || !("specimenId" in d)) continue;
    for (const id of d.accepted)
      assert.equal(validate(d, point(id), ctx).correct, true, `${a.id}: accepted ${id}`);
    for (const id of d.candidates ?? [])
      if (!d.accepted.includes(id))
        assert.equal(
          validate(d, point(id), ctx).correct,
          false,
          `${a.id}: distractor ${id} hits an answer`,
        );
  }
});

test("engine: tissue identification by choice and by explicit typed names", () => {
  const ch = act("cub-identify-alt");
  assert.equal(validate(ch, { kind: "choice", id: "cub" }, ctx).correct, true);
  const w = validate(ch, { kind: "choice", id: "col" }, ctx);
  assert.equal(w.correct, false);
  assert.match(w.messages[0]!, /not clearly taller/);
  const tx = act("cub-identify-text");
  assert.equal(
    validate(tx, { kind: "text", text: "  Simple Cuboidal Epithelium. " }, ctx).correct,
    true,
  );
  assert.equal(validate(tx, { kind: "text", text: "the simple cuboidal" }, ctx).correct, true);
  const part = validate(tx, { kind: "text", text: "cuboidal epithelium" }, ctx);
  assert.equal(part.correct, false);
  assert.match(part.messages[0]!, /arrangement/);
  assert.equal(
    validate(tx, { kind: "text", text: "simple cubodial" }, ctx).correct,
    false,
    "no fuzzy matching",
  );
  const ss = act("ss-identify-text");
  assert.equal(
    validate(ss, { kind: "text", text: "Non-keratinized stratified squamous epithelium" }, ctx)
      .correct,
    true,
  );
});

test("engine: classify, label (with duplicates), compare and spot-the-error", () => {
  const cl = act("ep-classify-shape") as Extract<
    MicroscopyActivityDef,
    { template: "classify_tissue" }
  >;
  const r1 = validate(cl, { kind: "map", value: { ...cl.answer, s1: "cuboidal" } }, ctx);
  assert.equal(r1.correct, false);
  assert.equal(r1.correctCount, 5);
  const lb = act("cub-label") as Extract<MicroscopyActivityDef, { template: "label_micrograph" }>;
  assert.equal(validate(lb, solutionOf(lb), ctx).correct, true);
  const dup = validate(
    lb,
    { kind: "map", value: { t1: "nuc", t2: "nuc", t3: "lumen", t4: "basal" } },
    ctx,
  );
  assert.ok(dup.messages.some((m) => m.includes("used twice")));
  const cmp = act("cmp-cub-col") as Extract<MicroscopyActivityDef, { template: "compare_tissues" }>;
  const r2 = validate(cmp, { kind: "map", value: { ...cmp.answer, s4: "a" } }, ctx);
  assert.equal(r2.correct, false);
  assert.ok(r2.messages.some((m) => m.includes("Both are simple")));
  const sp = act("col-spot-error");
  assert.equal(validate(sp, { kind: "set", ids: ["c2", "c4"] }, ctx).correct, true);
  const partial = validate(sp, { kind: "set", ids: ["c2", "c1"] }, ctx);
  assert.equal(partial.correct, false);
  assert.ok(partial.messages.some((m) => m.includes("still unflagged")));
  assert.ok(partial.messages.some((m) => m.includes("actually correct")));
});

test("lifecycle: show solution only after an attempt; retry clears inputs, keeps the record", () => {
  const def = act("cub-identify-alt");
  let s = initialAttempt(def);
  assert.equal(canReveal(def, s), false, "no solution before an attempt");
  s = run(def, respond({ kind: "choice", id: "sq" }), { type: "check" });
  assert.equal(s.phase, "incorrect");
  assert.equal(s.solutionShown, false, "first incorrect attempt does not reveal the answer");
  s = attemptReducer(def, ctx)(s, { type: "retry", clear: true });
  assert.deepEqual(s.response, { kind: "choice", id: null });
  assert.equal(s.attempts, 1);
  assert.equal(canReveal(def, s), true, "still offered while revising");
  s = attemptReducer(def, ctx)(s, { type: "reveal" });
  assert.equal(s.phase, "revealed");
  assert.deepEqual(s.response, { kind: "choice", id: "cub" });
  assert.equal(s.correctIndependently, false);
  assert.equal(s.firstAttemptCorrect, false);
});

test("lifecycle: pan and zoom are not attempts — only checks count", () => {
  const def = act("sq-locate-lining");
  // Choosing a point (after any number of viewport changes) only records a response.
  const s = run(def, respond(point("hs-003-glomerulus")), respond(point("hs-003-parietal")));
  assert.equal(s.attempts, 0);
  const c = attemptReducer(def, ctx)(s, { type: "check" });
  assert.equal(c.attempts, 1);
  assert.equal(c.phase, "correct");
});

// ------------------------------------------------------------------------------ rights and policy

test("rights: only verified, commercially usable, attributable media pass the gate", () => {
  for (const a of CONTENT.assets) assert.equal(rightsBlocker(a), null, a.id);
  const a = { ...CONTENT.assets[0]!, licence: "ALL-RIGHTS-RESERVED" as const };
  assert.ok(rightsBlocker(a));
});

test("policy: practice conceals names, annotations, reference text and source titles until resolved", () => {
  const def = act("cub-identify-alt");
  const before = displayPolicy("practice", { def, resolved: false });
  assert.deepEqual(
    [before.names, before.annotations, before.reference, before.sourceTitle, before.switcher],
    [false, false, false, false, false],
  );
  const after = displayPolicy("practice", { def, resolved: true });
  assert.equal(after.names && after.annotations && after.reference && after.sourceTitle, true);
  const locate = displayPolicy("activity", { def: act("cub-locate-lumen"), resolved: false });
  assert.equal(locate.annotations, false, "answer overlay hidden while locating");
  assert.equal(locate.names, true, "a specimen name doesn't reveal a location");
  const ident = displayPolicy("activity", { def, resolved: false });
  assert.equal(ident.names, false, "the name would reveal an identification answer");
  const indep = displayPolicy("compare-independent", { resolved: false });
  assert.equal(indep.names, false);
  const asset = CONTENT.assets.find((x) => x.id === "wc-db18c3e8e8")!;
  assert.ok(!attributionText(asset, false).toLowerCase().includes("cuboidal"));
  assert.ok(attributionText(asset, true).includes("cuboidal"));
  assert.ok(attributionText(asset, false).includes("Echinaceapallida"), "creator always credited");
});

// ------------------------------------------------------------------------------ search and practice

test("search: topics, specimens and features by name, alias, stain and source; with filters", () => {
  const top = (q: string) => searchIndex(SEARCH_INDEX, q)[0];
  assert.equal(top("urothelium")?.id, "transitional");
  assert.equal(top("respiratory epithelium")?.id, "pseudostratified");
  assert.equal(top("goblet")?.kind, "feature");
  assert.ok(searchIndex(SEARCH_INDEX, "PAS").some((r) => r.id === "hs-003"));
  assert.ok(searchIndex(SEARCH_INDEX, "Echinaceapallida").every((r) => r.kind === "specimen"));
  assert.ok(searchIndex(SEARCH_INDEX, "bladder", { kind: "specimen" }).length >= 2);
  assert.equal(searchIndex(SEARCH_INDEX, "zzzz").length, 0);
  const whole = searchIndex(SEARCH_INDEX, "", { preparation: "whole mount", kind: "specimen" });
  assert.deepEqual(whole.map((r) => r.id).sort(), ["hs-004", "hs-005"]);
  assert.ok(searchIndex(SEARCH_INDEX, "", { annotated: true }).every((r) => r.facets.annotated));
});

test("practice: distinct items, alternatives first, shortfall disclosed, recap from session state", () => {
  const specimens = new Map(CONTENT.specimens.map((s) => [s.id, s]));
  const pool = practicePool(ACTIVITY_LIST, { topicIds: ["transitional"] });
  assert.ok(pool.every((a) => a.topicIds.includes("transitional")));
  const s = buildPracticeSession(pool, 50, "seed-a", specimens);
  assert.equal(s.limited, true);
  assert.equal(s.items.length, pool.length, "never padded with repeats");
  assert.equal(new Set(s.items.map((a) => a.id)).size, s.items.length);
  const all = buildPracticeSession(practicePool(ACTIVITY_LIST, {}), 10, "seed-b", specimens);
  assert.equal(all.items.length, 10);
  assert.ok(all.items[0]!.specimenIds.some((id) => specimens.get(id)?.role === "alternative"));
  for (let i = 1; i < all.items.length; i++)
    assert.ok(
      !all.items[i]!.specimenIds.some((x) => all.items[i - 1]!.specimenIds.includes(x)),
      "same specimen twice in a row",
    );
  assert.deepEqual(
    buildPracticeSession(pool, 3, "x", specimens).items.map((a) => a.id),
    buildPracticeSession(pool, 3, "x", specimens).items.map((a) => a.id),
  );
  const d0 = all.items[0]!.def;
  const right = run(d0, respond(solutionOf(d0)!), { type: "check" });
  const recap = summarisePractice([outcomeOf("a", right), outcomeOf("b", undefined)]);
  assert.deepEqual([recap.attempted, recap.correctFirstTime, recap.skipped], [1, 1, ["b"]]);
});

// ------------------------------------------------------------------------------ files and persistence

function webpSize(buf: Buffer): [number, number] {
  assert.equal(buf.toString("ascii", 0, 4), "RIFF");
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (chunk === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  const b = buf.readUInt32LE(21);
  return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)];
}

test("media: every derivative is a versioned object in the public histology bucket", () => {
  assert.match(
    HISTOLOGY_MEDIA_BASE,
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/histology$/,
  );
  const manifest = JSON.parse(readFileSync("scripts/histology/derivatives.json", "utf8")) as {
    mediaBase: string;
    sets: typeof DERIVATIVES;
  };
  assert.equal(manifest.mediaBase, HISTOLOGY_MEDIA_BASE, "derivatives.gen.ts is out of date");
  assert.deepEqual(manifest.sets, DERIVATIVES, "derivatives.gen.ts is out of date");
  for (const [id, d] of Object.entries(DERIVATIVES)) {
    for (const k of ["icon", "thumb", "preview", "full"] as const) {
      const f = d[k];
      assert.equal(f.path, `${id}/v${d.version}/${k}.webp`, `${id} ${k} object key`);
      assert.equal(f.url, `${HISTOLOGY_MEDIA_BASE}/${f.path}`, `${id} ${k} URL`);
    }
    assert.deepEqual([d.full.w, d.full.h], d.frame, `${id} full is the native frame`);
  }
  assert.ok(!existsSync("public/histology"), "images must not be shipped in public/");
});

test("files: local build matches the recorded sizes; nothing is upscaled", () => {
  if (!existsSync(".histology-media")) {
    console.log("  (skipped: no local .histology-media/ — the images live only in storage)");
    return;
  }
  for (const [id, d] of Object.entries(DERIVATIVES)) {
    for (const k of ["icon", "thumb", "preview", "full"] as const) {
      const f = d[k];
      const buf = readFileSync(join(".histology-media", f.path));
      assert.equal(buf.length, f.bytes, `${id} ${k} bytes`);
      assert.deepEqual(webpSize(buf), [f.w, f.h], `${id} ${k} size`);
    }
  }
});

test("persistence: histology code never stores learning data or touches pathway progress", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(n)) files.push(p);
    }
  };
  walk("src/features/anatomy-lab/histology");
  walk("src/routes");
  const forbidden =
    /localStorage|sessionStorage|indexedDB|document\.cookie|progress\/|anatomy_pathway_progress|createServerFn|@supabase\/|integrations\/supabase/;
  for (const f of files) {
    if (f.startsWith("src/routes") && !f.includes("histology")) continue;
    assert.ok(!forbidden.test(readFileSync(f, "utf8")), `${f} persists or syncs data`);
  }
  assert.ok(files.length > 10);
});

// ------------------------------------------------------------------------------ run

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
const report = validateContent(CONTENT);
console.log(`\n${passed} histology tests passed`);
console.log(`Awaiting expert review (does not block publication): ${report.unreviewed.join(", ")}`);
for (const w of report.issues.filter((i) => i.level === "warning"))
  console.log(`  ⚠ ${w.where}: ${w.message}`);
void bounds;
