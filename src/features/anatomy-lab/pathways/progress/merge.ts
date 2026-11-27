import type { ModuleProgress, PathwayProgress, ProgressDoc } from "./model";
import { PROGRESS_SCHEMA } from "./model";

/**
 * Merge two progress documents (this device and the account, or an anonymous device record and
 * the account after sign-in). Deterministic, commutative and idempotent:
 *
 *  - completions are unioned (earliest time kept), so nothing completed is silently lost;
 *  - an explicit reset wins over anything completed before it, on either side;
 *  - the resume position and draft come from whichever side moved most recently;
 *  - ids are keys, so merging never duplicates entries.
 */

const later = (a?: string, b?: string) => (!a ? b : !b ? a : a >= b ? a : b);

/** Compare dotted numeric versions ("0.10.0" > "0.9.2"). */
export function compareVersion(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
const newerVersion = (a: string, b: string) => (compareVersion(a, b) >= 0 ? a : b);
const earlier = (a: string, b: string) => (a <= b ? a : b);

function mergeTimes<K extends string>(
  a: Partial<Record<K, string>>,
  b: Partial<Record<K, string>>,
  resetAt: string | undefined,
): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const src of [a, b])
    for (const k of Object.keys(src) as K[]) {
      const t = src[k]!;
      if (resetAt && t <= resetAt) continue;
      out[k] = out[k] ? earlier(out[k]!, t) : t;
    }
  return out;
}

export function mergeModule(a: ModuleProgress, b: ModuleProgress): ModuleProgress {
  const resetAt = later(a.resetAt, b.resetAt);
  const keep = (t?: string) => (t && (!resetAt || t > resetAt) ? t : undefined);
  const completedAt = [keep(a.completedAt), keep(b.completedAt)].filter(Boolean).sort()[0];
  const pa = keep(a.position?.at) ? a.position : undefined;
  const pb = keep(b.position?.at) ? b.position : undefined;
  const position = !pa ? pb : !pb ? pa : pa.at >= pb.at ? pa : pb;
  const da = keep(a.draft?.at) ? a.draft : undefined;
  const db = keep(b.draft?.at) ? b.draft : undefined;
  const draft = !da ? db : !db ? da : da.at >= db.at ? da : db;
  return {
    moduleId: a.moduleId,
    contentVersion: newerVersion(a.contentVersion, b.contentVersion),
    completedSteps: mergeTimes(a.completedSteps, b.completedSteps, resetAt) as Record<
      string,
      string
    >,
    completedStages: mergeTimes(a.completedStages, b.completedStages, resetAt),
    ...(completedAt ? { completedAt } : {}),
    ...(resetAt ? { resetAt } : {}),
    ...(position ? { position } : {}),
    ...(draft ? { draft } : {}),
  };
}

export function mergePathway(a: PathwayProgress, b: PathwayProgress): PathwayProgress {
  const modules: Record<string, ModuleProgress> = { ...a.modules };
  for (const [id, m] of Object.entries(b.modules))
    modules[id] = modules[id] ? mergeModule(modules[id]!, m) : m;
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return {
    pathwayId: a.pathwayId,
    contentVersion: newerVersion(a.contentVersion, b.contentVersion),
    modules,
    ...((newer.lastModuleId ?? a.lastModuleId ?? b.lastModuleId)
      ? { lastModuleId: newer.lastModuleId ?? a.lastModuleId ?? b.lastModuleId }
      : {}),
    updatedAt: later(a.updatedAt, b.updatedAt)!,
  };
}

export function mergeDocs(a: ProgressDoc, b: ProgressDoc): ProgressDoc {
  const pathways: Record<string, PathwayProgress> = { ...a.pathways };
  for (const [id, p] of Object.entries(b.pathways))
    pathways[id] = pathways[id] ? mergePathway(pathways[id]!, p) : p;
  return { schema: PROGRESS_SCHEMA, pathways };
}

/** Stable JSON for change detection (key order independent). */
export function stableKey(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableKey).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableKey(obj[k])}`)
    .join(",")}}`;
}
