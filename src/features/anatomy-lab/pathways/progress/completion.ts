import { isAuthoredModule, STAGES, type PathwayDef } from "../schema";
import { requiredSteps, type PathwayProgress } from "./model";

/**
 * Modules of `pathway` that the saved progress shows as genuinely complete, for
 * XP: the module is published (draft modules are never presented as complete),
 * and every required step of every stage is recorded as done after the last
 * reset. Opening or browsing a module never qualifies.
 */
export function verifiedCompletedModules(pathway: PathwayDef, progress: PathwayProgress): string[] {
  return pathway.modules
    .filter(isAuthoredModule)
    .filter((module) => module.status === "published")
    .filter((module) => {
      const mp = progress.modules[module.id];
      if (!mp?.completedAt) return false;
      const afterReset = (time: string | undefined) => !!time && (!mp.resetAt || time > mp.resetAt);
      if (!afterReset(mp.completedAt)) return false;
      return STAGES.every((stage) =>
        requiredSteps(module, stage).every((stepId) => afterReset(mp.completedSteps[stepId])),
      );
    })
    .map((module) => module.id);
}
