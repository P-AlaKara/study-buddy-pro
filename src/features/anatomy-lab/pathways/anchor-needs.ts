import type { ModuleDef, SceneConfig } from "./schema";

/**
 * Where a module places labels or numbered markers on the 3D model. A marker or label is only
 * meaningful if it sits on a part of the structure that is VISIBLE from that view — a marker on
 * pectineus drawn over the femoral vein would point at the wrong structure. Anchors are therefore
 * computed per view (scripts/anatomy-pathways/compute-anchors.ts) and verified by the tests.
 *
 * Keys: the step id for the step's own scene, `${stepId}#${layerOrStopId}` for a reveal layer or
 * camera stop.
 */

export interface AnchorNeed {
  key: string;
  scene: SceneConfig;
  /** Structures that get a label or marker in this view. */
  ids: string[];
}

export const visualKey = (stepId: string, subId?: string) =>
  subId ? `${stepId}#${subId}` : stepId;

export function anchorNeeds(m: ModuleDef): AnchorNeed[] {
  const out: AnchorNeed[] = [];
  const labelled = (sc: SceneConfig) =>
    (sc.guidedLabels ?? []).filter((l) => !l.landmark).map((l) => l.id);
  const push = (key: string, scene: SceneConfig, ids: string[]) => {
    const unique = [...new Set(ids)];
    if (unique.length) out.push({ key, scene, ids: unique });
  };
  for (const stage of m.stages)
    for (const step of stage.steps) {
      const a = step.activity;
      if (step.visual.kind === "scene") {
        const markers: string[] = [];
        if (a.template === "identify_3d") markers.push(...a.candidates);
        if (a.template === "label_anchors" && a.surface.kind === "scene")
          markers.push(...a.anchors.map((x) => x.ref));
        if (a.template === "clinical_case_chain")
          for (const q of a.questions)
            if (q.template === "identify_3d") markers.push(...q.candidates);
        push(visualKey(step.id), step.visual.scene, [...labelled(step.visual.scene), ...markers]);
      }
      if (a.template === "guided_reveal")
        for (const l of a.layers)
          if (l.visual.kind === "scene")
            push(visualKey(step.id, l.id), l.visual.scene, labelled(l.visual.scene));
      if (a.template === "guided_camera_step")
        for (const s of a.stops) push(visualKey(step.id, s.id), s.scene, labelled(s.scene));
    }
  return out;
}
