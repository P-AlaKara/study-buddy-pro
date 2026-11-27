import {
  STAGES,
  isAuthoredModule,
  type ModuleDef,
  type PathwayDef,
  type StageKey,
} from "../schema";
import {
  PROGRESS_SCHEMA,
  resumeTarget,
  rollUp,
  stepIds,
  type Json,
  type ModuleProgress,
  type PathwayProgress,
  type ProgressDoc,
} from "./model";

/**
 * Bring stored progress up to the current content:
 *  - renamed steps are mapped through the module's `stepIdMigrations` (chains allowed);
 *  - completion of steps that no longer exist is dropped (it cannot count towards anything), but
 *    stage and module completion already earned is kept;
 *  - an invalid resume location moves to the nearest valid step in the same stage;
 *  - drafts for changed or removed steps are discarded;
 *  - progress for unknown pathways or modules is left untouched (it may belong to newer content).
 */

function mapStep(m: ModuleDef, id: string): string {
  let cur = id;
  for (let i = 0; i < 8 && m.stepIdMigrations?.[cur]; i++) cur = m.stepIdMigrations[cur]!;
  return cur;
}

export function migrateModule(m: ModuleDef, mp: ModuleProgress, now: string): ModuleProgress {
  const valid = stepIds(m);
  const completedSteps: Record<string, string> = {};
  for (const [id, t] of Object.entries(mp.completedSteps)) {
    const to = mapStep(m, id);
    if (!valid.has(to)) continue;
    completedSteps[to] = completedSteps[to] && completedSteps[to]! < t ? completedSteps[to]! : t;
  }
  const completedStages: ModuleProgress["completedStages"] = {};
  for (const k of STAGES) if (mp.completedStages[k]) completedStages[k] = mp.completedStages[k];
  let position = mp.position;
  if (position) {
    const to = mapStep(m, position.stepId);
    if (valid.has(to)) position = { ...position, stepId: to };
    else {
      const stage = m.stages.some((s) => s.key === position!.stage) ? position.stage : undefined;
      const { position: _stale, ...rest } = mp;
      const target = resumeTarget(m, { ...rest, completedSteps }, stage);
      position = { stage: target.stage, stepId: target.stepId, at: position.at };
    }
  }
  const draft =
    mp.draft && valid.has(mp.draft.stepId) && mapStep(m, mp.draft.stepId) === mp.draft.stepId
      ? mp.draft
      : undefined;
  const migrated: ModuleProgress = {
    moduleId: m.id,
    contentVersion: m.version,
    completedSteps,
    completedStages,
    ...(mp.completedAt ? { completedAt: mp.completedAt } : {}),
    ...(mp.resetAt ? { resetAt: mp.resetAt } : {}),
    ...(position ? { position } : {}),
    ...(draft ? { draft } : {}),
  };
  return rollUp(m, migrated, now);
}

export function migratePathway(p: PathwayDef, pp: PathwayProgress, now: string): PathwayProgress {
  const modules: Record<string, ModuleProgress> = {};
  for (const [id, mp] of Object.entries(pp.modules)) {
    const m = p.modules.find((x) => x.id === id);
    modules[id] = m && isAuthoredModule(m) ? migrateModule(m, mp, now) : mp;
  }
  return { ...pp, contentVersion: p.version, modules };
}

export function migrateDoc(doc: ProgressDoc, pathways: PathwayDef[], now: string): ProgressDoc {
  const out: ProgressDoc = { schema: PROGRESS_SCHEMA, pathways: {} };
  for (const [id, pp] of Object.entries(doc.pathways)) {
    const p = pathways.find((x) => x.id === id);
    out.pathways[id] = p ? migratePathway(p, pp, now) : pp;
  }
  return out;
}

/**
 * Parse untrusted stored JSON (localStorage or the server) into a progress document, dropping
 * anything malformed rather than failing.
 */
export function parseDoc(raw: unknown): ProgressDoc {
  const doc: ProgressDoc = { schema: PROGRESS_SCHEMA, pathways: {} };
  if (!raw || typeof raw !== "object") return doc;
  const src = (raw as { pathways?: unknown }).pathways;
  if (!src || typeof src !== "object") return doc;
  for (const [pid, pv] of Object.entries(src as Record<string, unknown>)) {
    const p = parsePathway(pid, pv);
    if (p) doc.pathways[pid] = p;
  }
  return doc;
}

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const isTime = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));

function times(v: unknown, keyOk: (k: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, t] of Object.entries(v as Record<string, unknown>))
    if (keyOk(k) && isTime(t)) out[k] = t;
  return out;
}

interface RawModule {
  contentVersion?: unknown;
  completedSteps?: unknown;
  completedStages?: unknown;
  completedAt?: unknown;
  resetAt?: unknown;
  position?: { stage?: unknown; stepId?: unknown; at?: unknown } | null;
  draft?: { stepId?: unknown; response?: unknown; at?: unknown } | null;
}
interface RawPathway {
  contentVersion?: unknown;
  modules?: unknown;
  lastModuleId?: unknown;
  updatedAt?: unknown;
}

export function parsePathway(pid: string, v: unknown): PathwayProgress | null {
  if (!ID.test(pid) || !v || typeof v !== "object") return null;
  const o = v as RawPathway;
  const modules: Record<string, ModuleProgress> = {};
  if (o.modules && typeof o.modules === "object")
    for (const [mid, mv] of Object.entries(o.modules as Record<string, unknown>)) {
      if (!ID.test(mid) || !mv || typeof mv !== "object") continue;
      const m = mv as RawModule;
      const pos = m.position && typeof m.position === "object" ? m.position : undefined;
      const draft = m.draft && typeof m.draft === "object" ? m.draft : undefined;
      const mp: ModuleProgress = {
        moduleId: mid,
        contentVersion: typeof m.contentVersion === "string" ? m.contentVersion.slice(0, 20) : "0",
        completedSteps: times(m.completedSteps, (k) => ID.test(k)),
        completedStages: times(m.completedStages, (k) => (STAGES as string[]).includes(k)),
      };
      if (isTime(m.completedAt)) mp.completedAt = m.completedAt;
      if (isTime(m.resetAt)) mp.resetAt = m.resetAt;
      if (
        pos &&
        typeof pos.stepId === "string" &&
        ID.test(pos.stepId) &&
        (STAGES as unknown[]).includes(pos.stage) &&
        isTime(pos.at)
      )
        mp.position = { stage: pos.stage as StageKey, stepId: pos.stepId, at: pos.at };
      if (
        draft &&
        typeof draft.stepId === "string" &&
        ID.test(draft.stepId) &&
        isTime(draft.at) &&
        JSON.stringify(draft.response ?? null).length <= 4000
      )
        mp.draft = {
          stepId: draft.stepId,
          response: JSON.parse(JSON.stringify(draft.response ?? null)) as Json,
          at: draft.at,
        };
      modules[mid] = mp;
    }
  const out: PathwayProgress = {
    pathwayId: pid,
    contentVersion: typeof o.contentVersion === "string" ? o.contentVersion.slice(0, 20) : "0",
    modules,
    updatedAt: isTime(o.updatedAt) ? o.updatedAt : new Date(0).toISOString(),
  };
  if (typeof o.lastModuleId === "string" && ID.test(o.lastModuleId))
    out.lastModuleId = o.lastModuleId;
  return out;
}
