// Per-device OSCE progress (best result per station, mode and interaction
// format). Server-side attempt records are the durable cross-device history;
// this cache keeps the hub and library instant and works offline.
import type { GlobalRating } from "./engine.js";
import type { OsceInteractionFormat, OsceMode } from "./schema.js";

export const OSCE_PROGRESS_STORAGE_KEY = "medley-osce-progress-v2";
export const LEGACY_OSCE_PROGRESS_STORAGE_KEY = "medley-osce-progress-v1";

export const OSCE_RATING_LABELS: Record<GlobalRating, string> = {
  clear_fail: "Clear Fail",
  borderline: "Borderline",
  pass: "Pass",
  good: "Good",
  excellent: "Excellent",
};

/** "legacy" marks results recorded before interaction formats were tracked. */
export type OsceProgressFormat = OsceInteractionFormat | "legacy";
export type OsceProgressKey = `${OsceMode}:${OsceProgressFormat}`;

export interface OsceResultProgress {
  bestPercent: number;
  bestMarks: number;
  marksAvailable: number;
  attempts: number;
  bestAt: string;
  lastAttemptAt: string;
}

export interface OsceStationProgress {
  attempts: number;
  lastAttemptAt: string;
  results: Partial<Record<OsceProgressKey, OsceResultProgress>>;
}

export interface OsceProgress {
  version: 2;
  stations: Record<string, OsceStationProgress>;
}

export interface OsceProgressSummary {
  id: string;
  stationId: string;
  mode: OsceMode;
  format: OsceProgressFormat;
  score: number;
  attempts: number;
  completedAt: string;
}

/** The fields of a StationEvaluation that progress needs. */
export interface OsceAttemptOutcome {
  stationId: string;
  mode: OsceMode;
  format: OsceInteractionFormat;
  percent: number;
  marksAwarded: number;
  marksAvailable: number;
}

type ProgressStorage = Pick<Storage, "getItem" | "setItem">;

interface LegacyModeProgress {
  bestRating: GlobalRating;
  bestComposite: number;
  attempts: number;
  completedAt: string;
}

export function emptyOsceProgress(): OsceProgress {
  return { version: 2, stations: {} };
}

function browserStorage(): ProgressStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(storage: ProgressStorage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? "null") as unknown;
  } catch {
    return null;
  }
}

function migrateLegacy(value: unknown): OsceProgress {
  const progress = emptyOsceProgress();
  if (!value || typeof value !== "object") return progress;
  const legacy = value as {
    version?: number;
    stations?: Record<string, Record<string, LegacyModeProgress>>;
  };
  if (legacy.version !== 1 || !legacy.stations || typeof legacy.stations !== "object")
    return progress;
  for (const [stationId, modes] of Object.entries(legacy.stations)) {
    const station: OsceStationProgress = { attempts: 0, lastAttemptAt: "", results: {} };
    for (const mode of ["learn", "practice", "exam"] as const) {
      const entry = modes?.[mode];
      if (!entry) continue;
      station.attempts += entry.attempts;
      station.lastAttemptAt =
        entry.completedAt > station.lastAttemptAt ? entry.completedAt : station.lastAttemptAt;
      station.results[`${mode}:legacy`] = {
        bestPercent: entry.bestComposite,
        bestMarks: entry.bestComposite,
        marksAvailable: 100,
        attempts: entry.attempts,
        bestAt: entry.completedAt,
        lastAttemptAt: entry.completedAt,
      };
    }
    if (station.attempts) progress.stations[stationId] = station;
  }
  return progress;
}

export function loadOsceProgress(storage: ProgressStorage | null = browserStorage()): OsceProgress {
  if (!storage) return emptyOsceProgress();
  const current = readJson(storage, OSCE_PROGRESS_STORAGE_KEY);
  if (current && typeof current === "object") {
    const candidate = current as Partial<OsceProgress>;
    if (candidate.version === 2 && candidate.stations && typeof candidate.stations === "object") {
      return candidate as OsceProgress;
    }
  }
  return migrateLegacy(readJson(storage, LEGACY_OSCE_PROGRESS_STORAGE_KEY));
}

export function saveOsceAttempt(
  outcome: OsceAttemptOutcome,
  storage: ProgressStorage | null = browserStorage(),
  completedAt = new Date().toISOString(),
): OsceProgress {
  const progress = loadOsceProgress(storage);
  const station = progress.stations[outcome.stationId] ?? {
    attempts: 0,
    lastAttemptAt: "",
    results: {},
  };
  const key: OsceProgressKey = `${outcome.mode}:${outcome.format}`;
  const previous = station.results[key];
  const better = !previous || outcome.percent > previous.bestPercent;
  const next: OsceProgress = {
    version: 2,
    stations: {
      ...progress.stations,
      [outcome.stationId]: {
        attempts: station.attempts + 1,
        lastAttemptAt: completedAt,
        results: {
          ...station.results,
          [key]: {
            bestPercent: better ? outcome.percent : previous.bestPercent,
            bestMarks: better ? outcome.marksAwarded : previous.bestMarks,
            marksAvailable: better ? outcome.marksAvailable : previous.marksAvailable,
            attempts: (previous?.attempts ?? 0) + 1,
            bestAt: better ? completedAt : previous.bestAt,
            lastAttemptAt: completedAt,
          },
        },
      },
    },
  };
  try {
    storage?.setItem(OSCE_PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be full or blocked; progress is also recorded server-side.
  }
  return next;
}

/** Best result for a station across modes and formats. */
export function bestStationResult(
  station: OsceStationProgress | undefined,
): { key: OsceProgressKey; result: OsceResultProgress } | null {
  if (!station) return null;
  let best: { key: OsceProgressKey; result: OsceResultProgress } | null = null;
  for (const [key, result] of Object.entries(station.results) as Array<
    [OsceProgressKey, OsceResultProgress]
  >) {
    if (!best || result.bestPercent > best.result.bestPercent) best = { key, result };
  }
  return best;
}

export function recommendedOsceMode(station: OsceStationProgress | undefined): OsceMode {
  const keys = Object.keys(station?.results ?? {});
  if (!keys.some((key) => key.startsWith("learn:"))) return "learn";
  if (!keys.some((key) => key.startsWith("practice:"))) return "practice";
  return "exam";
}

export function listOsceProgress(progress: OsceProgress): OsceProgressSummary[] {
  return Object.entries(progress.stations).flatMap(([stationId, station]) =>
    (Object.entries(station.results) as Array<[OsceProgressKey, OsceResultProgress]>).map(
      ([key, result]) => {
        const [mode, format] = key.split(":") as [OsceMode, OsceProgressFormat];
        return {
          id: `${stationId}:${key}`,
          stationId,
          mode,
          format,
          score: result.bestPercent,
          attempts: result.attempts,
          completedAt: result.lastAttemptAt,
        };
      },
    ),
  );
}
