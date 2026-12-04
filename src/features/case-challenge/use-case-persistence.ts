import type { GameState } from "./engine.js";
import { restoreEncounter, type SavedEncounter } from "./encounter-validity.js";
import type { MedicalCase } from "./schema.js";

const STORAGE_PREFIX = "jua.case-encounter.v1:";
const SCHEMA_VERSION = 1 as const;

interface PersistedEncounter {
  schema: typeof SCHEMA_VERSION;
  game: GameState;
  notes: string;
}

/**
 * Browser copy of an encounter. Student plays are keyed by the student's id so
 * two accounts on one device never see each other's progress (the account copy
 * lives on the server, see case-encounters.functions.ts); studio playtests pass
 * no owner and keep the unscoped key.
 */
function storageKey(caseId: string, owner?: string): string {
  return owner ? `${STORAGE_PREFIX}${owner}:${caseId}` : `${STORAGE_PREFIX}${caseId}`;
}

function readStored(key: string): PersistedEncounter | null {
  const raw = window.localStorage.getItem(key);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as PersistedEncounter;
  return parsed?.schema === SCHEMA_VERSION ? parsed : null;
}

/**
 * Restore a saved encounter (full `GameState` + clinical notes) for a case.
 * Returns null when nothing valid is stored — unknown case, schema drift, a
 * save that no longer fits the republished case, blocked/unavailable storage,
 * or on the server. The orchestrator drives restore from a single effect
 * (never a render initializer) so the SSR markup and the first client render
 * stay identical and hydration never mismatches.
 */
export function loadEncounter(
  caseId: string,
  definition?: MedicalCase,
  owner?: string,
): SavedEncounter | null {
  if (typeof window === "undefined") return null;
  try {
    let stored = readStored(storageKey(caseId, owner));
    if (!stored && owner) {
      // Saves from before per-account keys: adopt once, then drop the shared key.
      stored = readStored(storageKey(caseId));
      if (stored) window.localStorage.removeItem(storageKey(caseId));
    }
    if (!stored) return null;
    if (definition) return restoreEncounter(stored, definition);
    return stored.game?.version === 1 && stored.game.caseId === caseId
      ? { game: stored.game, notes: stored.notes ?? "" }
      : null;
  } catch {
    return null;
  }
}

/** Persist the live encounter so a refresh resumes exactly where it left off. */
export function saveEncounter(
  caseId: string,
  game: GameState,
  notes: string,
  owner?: string,
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PersistedEncounter = { schema: SCHEMA_VERSION, game, notes };
    window.localStorage.setItem(storageKey(caseId, owner), JSON.stringify(payload));
  } catch {
    // Private mode / quota / blocked storage — the simulator still works, the
    // encounter just won't survive a refresh.
  }
}

/** Remove a saved encounter (used when the student restarts a case). */
export function clearEncounter(caseId: string, owner?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey(caseId, owner));
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
