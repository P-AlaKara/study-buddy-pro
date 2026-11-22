// Per-tab persistence of an in-progress attempt so a reload resumes the
// station instead of losing it. Stored in sessionStorage (cleared with the tab).
import type { OsceInteractionFormat, OsceMode } from "./schema.js";

const PREFIX = "medley-osce-run:";

export interface StoredRun<TState = unknown, TExtra = Record<string, unknown>> {
  version: 1;
  stationId: string;
  mode: OsceMode;
  format: OsceInteractionFormat;
  clientAttemptId: string;
  startedAt: string;
  state: TState;
  extra: TExtra;
}

export function readRun<TState, TExtra = Record<string, unknown>>(
  stationId: string,
): StoredRun<TState, TExtra> | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(
      window.sessionStorage.getItem(`${PREFIX}${stationId}`) ?? "null",
    ) as StoredRun<TState, TExtra> | null;
    return parsed?.version === 1 && parsed.stationId === stationId ? parsed : null;
  } catch {
    return null;
  }
}

export function writeRun(run: StoredRun): void {
  try {
    window.sessionStorage.setItem(`${PREFIX}${run.stationId}`, JSON.stringify(run));
  } catch {
    // Storage may be full or blocked; the attempt continues in memory.
  }
}

export function clearRun(stationId: string): void {
  try {
    window.sessionStorage.removeItem(`${PREFIX}${stationId}`);
    window.sessionStorage.removeItem(`medley-osce-notes:${stationId}`);
  } catch {
    // Nothing to clear.
  }
}

export function newAttemptId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-0000-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, "0")}`;
}
