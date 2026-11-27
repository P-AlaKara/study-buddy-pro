import { isResolved, type AttemptState } from "./engine/lifecycle";
import { ANSWER_SENSITIVE, SUBMITTED, type ActivityDef, type CaseQuestion } from "./engine/types";
import type { SceneConfig, StageKey, StepDef, Visual } from "./schema";

/**
 * Session policy (pure): how renderer events and reference tools are interpreted for the active
 * activity. This is where answer leakage is prevented and where Explore mode is kept from
 * completing guided tasks.
 */

export type WorkspaceMode = "guided" | "explore";

export interface ViewPolicy {
  /** Names on the model: lesson labels and/or the name of a selected structure. */
  guidedLabels: boolean;
  selectionNames: boolean;
  /** Structure names on hover. */
  hoverNames: boolean;
  /** What a pick on the model means. */
  picks: "activity" | "select" | "ignore" | "explore";
  /** Camera events may complete an orientation challenge. */
  cameraCounts: boolean;
  explore: { allowed: boolean; reason?: string };
  hints: boolean;
  /** The activity can no longer change outcome: answers and names may be shown. */
  resolved: boolean;
  /** Retrieval mode (Test Yourself): no hints, labels or reference before submission. */
  retrieval: boolean;
}

/** The question currently answered (the current question of a clinical case). */
export function currentQuestion(def: ActivityDef, a: AttemptState): ActivityDef | CaseQuestion {
  if (def.template !== "clinical_case_chain") return def;
  return { ...def.questions[a.part]!, completion: def.completion };
}

export function currentAttempt(def: ActivityDef, a: AttemptState): AttemptState {
  return def.template === "clinical_case_chain" ? (a.parts[a.part] ?? a) : a;
}

export function isActivityResolved(def: ActivityDef, a: AttemptState): boolean {
  const q = currentQuestion(def, a);
  const s = currentAttempt(def, a);
  if (q.template === "orientation_challenge")
    return s.phase === "correct" || s.phase === "revealed";
  if (!SUBMITTED.has(q.template)) return true;
  return isResolved(def.completion, s);
}

export function viewPolicy(args: {
  stage: StageKey;
  def: ActivityDef;
  attempt: AttemptState;
  scene: SceneConfig | null;
  mode: WorkspaceMode;
}): ViewPolicy {
  const { stage, def, attempt, scene, mode } = args;
  const retrieval = stage === "test";
  const q = currentQuestion(def, attempt);
  const resolved = isActivityResolved(def, attempt);
  const sensitive = retrieval || ANSWER_SENSITIVE.has(q.template);
  const awaiting =
    !resolved && (SUBMITTED.has(q.template) || q.template === "orientation_challenge");
  const hidden = awaiting && sensitive;
  const sceneLabels = scene?.labels ?? "none";
  // Lesson labels never name an answer (checked by the editorial validator); during retrieval
  // they are off entirely until submission.
  const guidedLabels = sceneLabels === "guided" && !(retrieval && !resolved);
  const selectionNames = !hidden && (sceneLabels !== "none" || resolved);
  const explore = awaiting
    ? {
        allowed: false,
        reason: retrieval
          ? "Explore opens after you submit, so names and reference panels can't give the answer away."
          : "Explore opens once you've answered, so it can't give the answer away.",
      }
    : { allowed: true };
  const picks: ViewPolicy["picks"] =
    mode === "explore"
      ? "explore"
      : q.template === "identify_3d" && !resolved
        ? "activity"
        : selectionNames
          ? "select"
          : "ignore";
  return {
    guidedLabels: mode === "guided" && guidedLabels,
    selectionNames: mode === "explore" || selectionNames,
    hoverNames: mode === "explore" || selectionNames,
    picks,
    cameraCounts: mode === "guided" && q.template === "orientation_challenge" && !resolved,
    explore,
    hints: !retrieval && !resolved && (q.hints?.length ?? 0) > 0,
    resolved,
    retrieval,
  };
}

/**
 * Structures a step cannot be done without: answer targets, marker candidates, anchors and
 * assembly pieces, plus whatever a guided reveal or camera tour highlights or labels. If any is
 * missing from the loaded geometry, the step is explicitly unavailable and cannot complete.
 */
export function requiredStructures(step: StepDef): string[] {
  const a = step.activity;
  const out = new Set<string>();
  const fromScene = (v: Visual) => {
    if (v.kind !== "scene") return;
    for (const h of v.scene.highlight ?? []) out.add(h.id);
  };
  const add = (d: ActivityDef | CaseQuestion) => {
    if (d.template === "identify_3d") [d.target, ...d.candidates].forEach((x) => out.add(x));
    if (d.template === "unlabel_3d") out.add(d.target);
    if (d.template === "label_anchors" && d.surface.kind === "scene")
      d.anchors.forEach((x) => out.add(x.ref));
    if (d.template === "assemble_scene") d.candidates.forEach((x) => out.add(x));
    if (d.template === "guided_reveal") d.layers.forEach((l) => fromScene(l.visual));
    if (d.template === "guided_camera_step")
      d.stops.forEach((st) => {
        fromScene({ kind: "scene", scene: st.scene });
        (st.scene.guidedLabels ?? []).forEach((l) => out.add(l.id));
      });
  };
  add(a);
  if (a.template === "clinical_case_chain") a.questions.forEach(add);
  return [...out];
}
