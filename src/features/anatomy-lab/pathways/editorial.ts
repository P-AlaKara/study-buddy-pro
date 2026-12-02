import { anchorNeeds } from "./anchor-needs";
import { anchorFor, RIGHT_LANDMARKS } from "./content/anchors";
import { PATHWAY_SOURCES } from "./content/sources";
import { getDiagram } from "./diagrams";
import type { ActivityDef, CaseQuestion } from "./engine/types";
import {
  COVERAGE_DIMENSIONS,
  STAGES,
  type ModuleDef,
  type PathwayDef,
  type SceneConfig,
  type StageKey,
  type StepDef,
  type Visual,
} from "./schema";

/**
 * Editorial validation — an authoring check run by `npm run test:anatomy-pathways`, never a
 * student dashboard.
 *
 * Errors make content unusable or misleading (broken ids, answers that do not exist, answer
 * leakage during retrieval, missing anchors). Expert review does not gate publication (the same
 * decision as the Histology Lab: a review pipeline comes later); what still awaits review is
 * summarised in `unreviewed`, for information only.
 */

export interface EditorialIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface EditorialReport {
  moduleId: string;
  issues: EditorialIssue[];
  errors: EditorialIssue[];
  /** Every applicable coverage dimension is covered and nothing essential is unavailable. */
  comprehensive: boolean;
  /** What still awaits expert review (informational; never blocks publication). */
  unreviewed: string[];
}

export interface EditorialContext {
  /** Does a canonical structure id resolve in the anatomy catalogue (with geometry)? */
  hasStructure?: (id: string) => boolean;
  /** Does a reference record exist with this section filled? */
  hasRecordSection?: (structureId: string, section: string) => boolean;
}

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function validateModule(m: ModuleDef, ctx: EditorialContext = {}): EditorialReport {
  const issues: EditorialIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) =>
    issues.push({ level: "warning", where, message });
  const scene = new Set(m.sceneStructures);
  const objectives = new Set(m.objectives.map((o) => o.id));
  const allSteps = m.stages.flatMap((s) => s.steps.map((step) => ({ stage: s.key, step })));
  const stepIds = new Set<string>();

  if (!/^\d+\.\d+\.\d+$/.test(m.version)) err(m.id, `Version "${m.version}" is not x.y.z.`);
  if (m.objectives.length < 3 || m.objectives.length > 8)
    warn(m.id, `Modules should have 3–8 objectives (has ${m.objectives.length}).`);
  if (objectives.size !== m.objectives.length) err(m.id, "Objective ids must be unique.");
  const keys = m.stages.map((s) => s.key);
  if (keys.join() !== STAGES.join()) err(m.id, `Stages must be ${STAGES.join(", ")} in order.`);
  for (const s of m.sourceIds) if (!PATHWAY_SOURCES[s]) err(m.id, `Unknown source "${s}".`);
  const checkStructure = (where: string, id: string) => {
    if (!scene.has(id)) err(where, `Structure ${id} is not in the module's scene structures.`);
    if (ctx.hasStructure && !ctx.hasStructure(id))
      err(where, `Structure ${id} does not resolve to modelled geometry.`);
  };
  for (const id of m.sceneStructures)
    if (ctx.hasStructure && !ctx.hasStructure(id))
      err(m.id, `Scene structure ${id} does not resolve.`);

  for (const { stage, step } of allSteps) {
    const where = `${stage}/${step.id}`;
    if (!ID.test(step.id)) err(where, "Step id must be lower-case letters, digits and hyphens.");
    if (stepIds.has(step.id)) err(where, "Duplicate step id.");
    stepIds.add(step.id);
    if (m.stepIdMigrations?.[step.id]) err(where, "A retired step id cannot be reused.");
    if (!step.objectiveIds.length) err(where, "Every step must reference at least one objective.");
    for (const o of step.objectiveIds)
      if (!objectives.has(o)) err(where, `Unknown objective ${o}.`);
    if (!step.sourceIds.length) err(where, "Every step needs at least one source.");
    for (const s of step.sourceIds) if (!PATHWAY_SOURCES[s]) err(where, `Unknown source "${s}".`);
    for (const dd of step.deepDives ?? [])
      for (const sec of dd.sections)
        if (ctx.hasRecordSection && !ctx.hasRecordSection(dd.structureId, sec))
          warn(where, `Deep dive ${dd.structureId}.${sec} has no reference content.`);
    checkVisual(where, step.visual, stage, step, checkStructure, err);
    checkActivity(where, stage, step, step.activity, checkStructure, err, warn, m);
  }

  for (const s of m.stages) {
    if (!s.steps.some((x) => x.required)) err(s.key, "A stage needs at least one required step.");
  }
  const test = m.stages.find((s) => s.key === "test")?.steps ?? [];
  if (test.length < 5 || test.length > 12)
    warn("test", `Test Yourself should have about 5–12 items (has ${test.length}).`);
  const interactTypes = new Set(
    (m.stages.find((s) => s.key === "interact")?.steps ?? []).map((s) => s.activity.template),
  );
  if (interactTypes.size < 3)
    err("interact", "Interact needs at least three distinct activity types.");
  for (const { step } of allSteps)
    if (step.reviewStepId && !stepIds.has(step.reviewStepId))
      err(step.id, `Review step ${step.reviewStepId} does not exist.`);
  for (const o of m.objectives) {
    const used = (k: StageKey) =>
      m.stages.find((s) => s.key === k)?.steps.some((st) => st.objectiveIds.includes(o.id));
    if (!used("discover")) err(o.id, "Objective is not taught in Discover.");
    if (!used("test")) warn(o.id, "Objective is not assessed in Test Yourself.");
  }
  for (const [from, to] of Object.entries(m.stepIdMigrations ?? {}))
    if (!stepIds.has(to) && !m.stepIdMigrations?.[to])
      err("migrations", `Migration ${from} → ${to} points to a missing step.`);

  // Every label or marker needs an anchor that is visible in its view.
  for (const need of anchorNeeds(m))
    for (const id of need.ids)
      if (!m.viewAnchors[need.key]?.[id])
        err(need.key, `No view anchor for ${id}; run scripts/anatomy-pathways/compute-anchors.ts.`);

  // Coverage checklist.
  let comprehensive = true;
  for (const dim of COVERAGE_DIMENSIONS) {
    const c = m.coverage[dim];
    if (!c) {
      err("coverage", `Dimension "${dim}" is not classified.`);
      comprehensive = false;
      continue;
    }
    if (c.status === "covered") {
      if (!c.objectiveIds.length || !c.stepIds.length)
        err("coverage", `"${dim}" is marked covered without objectives and steps.`);
      for (const o of c.objectiveIds)
        if (!objectives.has(o)) err("coverage", `"${dim}" references unknown objective ${o}.`);
      for (const s of c.stepIds)
        if (!stepIds.has(s)) err("coverage", `"${dim}" references unknown step ${s}.`);
    } else if (c.status === "unavailable" && c.essential) comprehensive = false;
  }

  // Rights and accessibility are publication requirements; expert review is not (informational).
  if (m.status === "published") {
    if (!m.review.assetsVerified) err(m.id, "Published, but asset mappings are not verified.");
    if (!m.review.mediaRightsDocumented)
      err(m.id, "Published, but media rights are not documented.");
    if (!m.review.accessibilityAlternatives)
      err(m.id, "Published, but accessibility alternatives are missing.");
    if (!comprehensive) err(m.id, "Published, but essential coverage is unavailable.");
  }
  const unreviewed: string[] = [];
  if (m.review.medical !== "approved") unreviewed.push("Medical review not approved");
  const unreviewedSources = m.sourceIds.filter(
    (s) => PATHWAY_SOURCES[s]?.reviewStatus !== "reviewed",
  );
  if (unreviewedSources.length) unreviewed.push(`Sources: ${unreviewedSources.join(", ")}`);
  const diagrams = new Set<string>();
  for (const { step } of allSteps) collectDiagrams(step, diagrams);
  const draftDiagrams = [...diagrams].filter((d) => getDiagram(d)?.status !== "reviewed");
  if (draftDiagrams.length) unreviewed.push(`Diagrams: ${draftDiagrams.join(", ")}`);
  const errors = issues.filter((i) => i.level === "error");
  return { moduleId: m.id, issues, errors, comprehensive, unreviewed };
}

function collectDiagrams(step: StepDef, out: Set<string>) {
  const add = (v: Visual) => v.kind === "diagram" && out.add(v.diagramId);
  add(step.visual);
  const a = step.activity;
  if (a.template === "guided_reveal") a.layers.forEach((l) => add(l.visual));
  if (a.template === "identify_image_region") out.add(a.diagramId);
  if (a.template === "label_anchors" && a.surface.kind === "diagram") out.add(a.surface.diagramId);
  if (a.template === "clinical_case_chain")
    for (const q of a.questions) if (q.template === "identify_image_region") out.add(q.diagramId);
}

function checkScene(
  where: string,
  sc: SceneConfig,
  retrieval: boolean,
  checkStructure: (w: string, id: string) => void,
  err: (w: string, m: string) => void,
) {
  if (!sc.show.length) err(where, "A scene must show at least one structure.");
  for (const id of sc.show) checkStructure(where, id);
  const shown = new Set(sc.show);
  for (const h of sc.highlight ?? [])
    if (!shown.has(h.id)) err(where, `Highlighted ${h.id} is not shown.`);
  for (const l of sc.guidedLabels ?? []) {
    if (!shown.has(l.id)) err(where, `Labelled ${l.id} is not shown.`);
    const lm = l.landmark ? RIGHT_LANDMARKS[l.landmark] : undefined;
    if (l.landmark && !lm) err(where, `Unknown landmark ${l.landmark}.`);
    if (lm && lm.boneId !== l.id)
      err(where, `The ${lm.label} landmark belongs to ${lm.boneId}, not ${l.id}.`);
  }
  for (const id of Object.keys(sc.opacity ?? {}))
    if (!shown.has(id)) err(where, `Opacity set for ${id}, which is not shown.`);
  for (const id of sc.camera.focus ?? []) checkStructure(where, id);
  if (sc.labels === "none" && sc.guidedLabels?.length)
    err(where, 'Guided labels are ignored when labels are "none".');
  if (retrieval && sc.labels !== "none") err(where, 'Test Yourself scenes must use labels "none".');
}

function checkVisual(
  where: string,
  v: Visual,
  stage: StageKey,
  step: StepDef,
  checkStructure: (w: string, id: string) => void,
  err: (w: string, m: string) => void,
) {
  const retrieval = stage === "test";
  if (v.kind === "scene") {
    checkScene(where, v.scene, retrieval, checkStructure, err);
    // Answer leakage: an identification target must never carry a lesson label.
    const targets = answerStructures(step.activity);
    for (const l of v.scene.guidedLabels ?? [])
      if (targets.includes(l.id)) err(where, `Guided label on ${l.id} gives the answer away.`);
    for (const t of targets)
      if (!v.scene.show.includes(t) && step.activity.template !== "assemble_scene")
        err(where, `Answer structure ${t} is not shown in the scene.`);
  } else {
    const d = getDiagram(v.diagramId);
    if (!d) return err(where, `Unknown diagram ${v.diagramId}.`);
    const shapes = new Set(d.shapes.map((s) => s.id));
    for (const h of [...(v.highlight ?? []), ...(v.revealAfter ?? [])])
      if (!shapes.has(h)) err(where, `Diagram ${d.id} has no shape ${h}.`);
    if (retrieval && v.labels) err(where, "Test Yourself diagrams must hide their labels.");
    const a = step.activity;
    if (
      v.labels &&
      (a.template === "identify_image_region" ||
        (a.template === "label_anchors" && a.surface.kind === "diagram"))
    )
      err(where, "A diagram identification task cannot show the diagram's labels.");
  }
}

/** Structures whose names would answer the activity. */
function answerStructures(a: ActivityDef): string[] {
  switch (a.template) {
    case "identify_3d":
    case "unlabel_3d":
      return [a.target];
    case "label_anchors":
      return a.surface.kind === "scene" ? a.anchors.map((x) => x.ref) : [];
    case "clinical_case_chain":
      return a.questions.flatMap((q) => (q.template === "identify_3d" ? [q.target] : []));
    default:
      return [];
  }
}

function checkActivity(
  where: string,
  stage: StageKey,
  step: StepDef,
  a: ActivityDef | CaseQuestion,
  checkStructure: (w: string, id: string) => void,
  err: (w: string, m: string) => void,
  warn: (w: string, m: string) => void,
  m: ModuleDef,
) {
  const submitted = [
    "single_choice",
    "multi_choice",
    "identify_3d",
    "unlabel_3d",
    "identify_image_region",
    "match_pairs",
    "order_items",
    "categorize_items",
    "label_anchors",
    "assemble_scene",
    "clinical_case_chain",
  ].includes(a.template);
  if (stage === "test" && submitted && a.completion !== "submitted")
    err(where, 'Test Yourself items complete on submission ("submitted").');
  if (stage !== "test" && a.completion === "submitted")
    err(where, '"submitted" completion is reserved for Test Yourself.');
  if (stage !== "test" && submitted && a.completion !== "correct-or-solution")
    err(
      where,
      'Practice activities complete when correct or after the solution ("correct-or-solution").',
    );
  if (stage === "test" && !submitted)
    err(where, "Test Yourself items must be submitted activities.");
  if (!a.prompt.trim()) err(where, "Missing prompt.");
  const uniq = (ids: string[], what: string) => {
    if (new Set(ids).size !== ids.length) err(where, `Duplicate ${what} ids.`);
  };
  switch (a.template) {
    case "confirm":
      break;
    case "guided_camera_step":
      if (!a.stops.length) err(where, "Needs at least one camera stop.");
      uniq(
        a.stops.map((s) => s.id),
        "stop",
      );
      for (const s of a.stops) checkScene(`${where}#${s.id}`, s.scene, false, checkStructure, err);
      break;
    case "guided_reveal":
      if (!a.layers.length) err(where, "Needs at least one layer.");
      uniq(
        a.layers.map((l) => l.id),
        "layer",
      );
      for (const l of a.layers)
        checkVisual(
          `${where}#${l.id}`,
          l.visual,
          stage,
          { ...step, activity: a } as StepDef,
          checkStructure,
          err,
        );
      break;
    case "single_choice":
      uniq(
        a.options.map((o) => o.id),
        "option",
      );
      if (a.options.length < 2) err(where, "Needs at least two options.");
      if (!a.options.some((o) => o.id === a.correct)) err(where, "Correct option does not exist.");
      break;
    case "multi_choice":
      uniq(
        a.options.map((o) => o.id),
        "option",
      );
      if (!a.correct.length) err(where, "Needs at least one correct option.");
      for (const c of a.correct)
        if (!a.options.some((o) => o.id === c)) err(where, `Correct option ${c} does not exist.`);
      break;
    case "identify_3d": {
      checkStructure(where, a.target);
      if (!a.candidates.includes(a.target)) err(where, "Candidates must include the target.");
      if (a.candidates.length < 2)
        err(where, "The marker alternative needs at least two candidates.");
      for (const c of a.candidates) {
        checkStructure(where, c);
        if (!anchorFor(c, m.side)) err(where, `Candidate ${c} has no verified marker anchor.`);
      }
      break;
    }
    case "unlabel_3d":
      checkStructure(where, a.target);
      if (!a.accepted.length) err(where, "Needs accepted answers.");
      break;
    case "identify_image_region": {
      const d = getDiagram(a.diagramId);
      if (!d) {
        err(where, `Unknown diagram ${a.diagramId}.`);
        break;
      }
      const regions = new Set(d.shapes.filter((s) => s.role === "region").map((s) => s.id));
      if (!regions.has(a.target)) err(where, `Target ${a.target} is not a region of ${d.id}.`);
      for (const k of Object.keys(a.wrongFeedback ?? {}))
        if (!regions.has(k)) err(where, `Feedback for unknown region ${k}.`);
      break;
    }
    case "match_pairs":
      uniq(
        a.options.map((o) => o.id),
        "option",
      );
      for (const p of a.prompts)
        if (!a.options.some((o) => o.id === a.answer[p.id]))
          err(where, `Prompt ${p.id} has no valid answer.`);
      break;
    case "order_items": {
      const ids = a.items
        .map((i) => i.id)
        .sort()
        .join();
      if ([...a.initialOrder].sort().join() !== ids)
        err(where, "initialOrder must list every item once.");
      if ([...a.correctOrder].sort().join() !== ids)
        err(where, "correctOrder must list every item once.");
      if (a.initialOrder.join() === a.correctOrder.join())
        err(where, "The initial order must not already be correct.");
      break;
    }
    case "categorize_items":
      if (a.categories.length < 2) err(where, "Needs at least two categories.");
      for (const i of a.items)
        if (!a.categories.some((c) => c.id === a.answer[i.id]))
          err(where, `Item ${i.id} has no valid category.`);
      break;
    case "label_anchors": {
      uniq(
        a.labels.map((l) => l.id),
        "label",
      );
      const used = a.anchors.map((x) => a.answer[x.id]);
      for (const [i, x] of a.anchors.entries()) {
        if (!a.labels.some((l) => l.id === used[i]))
          err(where, `Anchor ${x.id} has no valid label.`);
        if (a.surface.kind === "scene") {
          checkStructure(where, x.ref);
          if (!anchorFor(x.ref, m.side))
            err(where, `Structure ${x.ref} has no verified anchor point.`);
        } else {
          const d = getDiagram(a.surface.diagramId);
          if (!d?.anchors.some((p) => p.id === x.ref))
            err(where, `Diagram anchor ${x.ref} does not exist.`);
        }
      }
      if (new Set(used).size !== used.length) err(where, "Two anchors share one answer.");
      break;
    }
    case "orientation_challenge":
      if (a.toleranceDeg < 10 || a.toleranceDeg > 45)
        warn(where, `Tolerance ${a.toleranceDeg}° is outside the usual 10–45°.`);
      break;
    case "assemble_scene":
      for (const c of a.candidates) checkStructure(where, c);
      for (const r of a.required)
        if (!a.candidates.includes(r)) err(where, `Required ${r} is not offered.`);
      break;
    case "clinical_case_chain":
      if (!a.questions.length) err(where, "A case needs at least one question.");
      uniq(
        a.questions.map((q) => q.id),
        "question",
      );
      for (const q of a.questions)
        checkActivity(
          `${where}/${q.id}`,
          stage,
          step,
          { ...q, completion: a.completion },
          checkStructure,
          err,
          warn,
          m,
        );
      break;
  }
}

export function validatePathway(p: PathwayDef, ctx: EditorialContext = {}) {
  const modules = p.modules.filter((x) => x.status !== "planned") as ModuleDef[];
  const ids = p.modules.map((x) => x.id);
  const issues: EditorialIssue[] = [];
  if (new Set(ids).size !== ids.length)
    issues.push({ level: "error", where: p.id, message: "Duplicate module ids." });
  return { issues, modules: modules.map((x) => validateModule(x, ctx)) };
}
