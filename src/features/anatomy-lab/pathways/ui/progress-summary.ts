import { findPathway } from "../content/catalogue";
import {
  isModuleAvailable,
  moduleStatus,
  pathwaySummary,
  resumeTarget,
  stepIds,
  type PathwayProgress,
  type ProgressDoc,
} from "../progress/model";
import { isAuthoredModule, type ModuleDef, type PathwayDef, type StageKey } from "../schema";

/** Helpers shared by the Anatomy Lab pages (pure). */

export function stepTitle(m: ModuleDef, stepId: string): string {
  for (const s of m.stages) {
    const st = s.steps.find((x) => x.id === stepId);
    if (st) return st.neutralTitle ?? st.title;
  }
  return "";
}

/** The most recent valid place to resume, or null when there is no saved progress. */
export function continueLearning(doc: ProgressDoc) {
  const recent = Object.values(doc.pathways).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  for (const pp of recent) {
    const pathway = findPathway(pp.pathwayId);
    if (!pathway) continue;
    const candidates = [
      pp.lastModuleId,
      ...Object.keys(pp.modules).filter((id) => id !== pp.lastModuleId),
    ].filter((x): x is string => !!x);
    for (const id of candidates) {
      const module = pathway.modules.find((m) => m.id === id);
      if (!module || !isAuthoredModule(module) || !isModuleAvailable(module)) continue;
      const mp = pp.modules[id];
      const ids = stepIds(module);
      const meaningful =
        !!mp &&
        ((mp.position && ids.has(mp.position.stepId)) ||
          Object.keys(mp.completedSteps).some((s) => ids.has(s)));
      if (!meaningful) continue;
      const target = resumeTarget(module, mp);
      const summary = pathwaySummary(pathway, pp);
      return {
        pathway,
        module,
        stage: target.stage,
        stepId: target.stepId,
        stepTitle: stepTitle(module, target.stepId),
        completedModules: summary.completedModules,
        availableModules: summary.availableModules,
        moduleComplete: moduleStatus(module, mp) === "completed",
      };
    }
  }
  return null;
}

export type PathwayAction = { label: "Start" | "Continue" | "Revisit"; moduleId?: string };

/** Start / Continue / Revisit for a pathway, pointing at the module to open. */
export function pathwayAction(p: PathwayDef, pp: PathwayProgress | undefined): PathwayAction {
  const modules = p.modules.filter(isAuthoredModule).filter(isModuleAvailable);
  if (!modules.length) return { label: "Start" };
  const started = modules.filter((m) => moduleStatus(m, pp?.modules[m.id]) !== "not-started");
  if (!started.length) return { label: "Start", moduleId: modules[0]!.id };
  const incomplete = modules.find((m) => moduleStatus(m, pp?.modules[m.id]) !== "completed");
  if (incomplete) {
    const last = pp?.lastModuleId && modules.find((m) => m.id === pp.lastModuleId);
    const target =
      last && moduleStatus(last, pp?.modules[last.id]) !== "completed" ? last : incomplete;
    return { label: "Continue", moduleId: target.id };
  }
  return { label: "Revisit", moduleId: modules[0]!.id };
}

export function moduleAction(m: ModuleDef, pp: PathwayProgress | undefined) {
  const st = moduleStatus(m, pp?.modules[m.id]);
  return st === "completed" ? "Revisit" : st === "in-progress" ? "Continue" : "Start";
}

export type { StageKey };
