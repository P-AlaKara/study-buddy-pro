import type { ModuleDef, StageKey } from "../schema";
import {
  completeStep,
  emptyModule,
  resetModule,
  setPosition,
  type Json,
  type ModuleProgress,
  type PathwayProgress,
} from "./model";

/**
 * Pathway-level updates used by the workspace (pure; applied through ProgressStore.update).
 * Each returns the same object when nothing meaningful changed, so no save is triggered.
 */

function withModule(
  m: ModuleDef,
  fn: (mp: ModuleProgress) => ModuleProgress,
): (pp: PathwayProgress) => PathwayProgress {
  return (pp) => {
    const before = pp.modules[m.id] ?? emptyModule(m);
    const after = fn(before);
    if (after === before && pp.modules[m.id] && pp.lastModuleId === m.id) return pp;
    return { ...pp, lastModuleId: m.id, modules: { ...pp.modules, [m.id]: after } };
  };
}

export const recordStep = (m: ModuleDef, stepId: string, now: string) =>
  withModule(m, (mp) => {
    const next = completeStep(m, mp, stepId, now);
    // A completed step's draft is no longer needed.
    if (next.draft?.stepId === stepId) {
      const { draft: _drop, ...rest } = next;
      return rest;
    }
    return next;
  });

export const recordPosition = (m: ModuleDef, stage: StageKey, stepId: string, now: string) =>
  withModule(m, (mp) => setPosition(mp, { stage, stepId, at: now }));

/** Minimal resumable draft for practice activities (never Test Yourself). */
export const recordDraft = (m: ModuleDef, stepId: string, response: Json, now: string) =>
  withModule(m, (mp) =>
    JSON.stringify(mp.draft?.response) === JSON.stringify(response) && mp.draft?.stepId === stepId
      ? mp
      : { ...mp, draft: { stepId, response, at: now } },
  );

export const recordReset = (m: ModuleDef, now: string) => withModule(m, () => resetModule(m, now));
