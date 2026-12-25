import type { GameState } from "./engine.js";
import type { MedicalCase } from "./schema.js";
import { actionIndex } from "./workbench.js";

/*
 * Pure checks on a saved case encounter, shared by the browser copy
 * (use-case-persistence), the account copy (case-encounters.functions) and the
 * home page's "Pick up where you left off" list.
 */

export interface SavedEncounter {
  game: GameState;
  notes: string;
}

const PHASES = new Set(["hook", "investigate", "commit", "debrief"]);
const ARRAY_FIELDS = [
  "completedActions",
  "discoveredEvidence",
  "harmfulActionIds",
  "committedTreatmentIds",
  "differential",
  "appliedDeteriorationRuleIds",
] as const;

/** Whether `value` looks like a saved `GameState` for `caseId` (schema version 1). */
export function isSavedGame(value: unknown, caseId: string): value is GameState {
  if (!value || typeof value !== "object") return false;
  const game = value as Record<string, unknown>;
  return (
    game["version"] === 1 &&
    game["caseId"] === caseId &&
    typeof game["phase"] === "string" &&
    PHASES.has(game["phase"]) &&
    (game["status"] === "active" || game["status"] === "complete") &&
    typeof game["sequence"] === "number" &&
    ARRAY_FIELDS.every((field) => Array.isArray(game[field]))
  );
}

/**
 * Whether a saved game still fits the case as it is now. Cases are edited and
 * republished in the case studio; a save that refers to an action, diagnosis
 * or deterioration event that no longer exists cannot be resumed safely.
 */
export function encounterFitsCase(game: GameState, definition: MedicalCase): boolean {
  // The case's own actions plus the shared catalogue's.
  const actions = actionIndex(definition);
  const diagnoses = new Set(definition.differential.map((item) => item.id));
  const rules = new Set(definition.deteriorationRules.map((rule) => rule.id));
  return (
    game.completedActions.every((entry) => actions.has(entry.actionId)) &&
    game.discoveredEvidence.every((entry) => actions.has(entry.actionId)) &&
    game.harmfulActionIds.every((id) => actions.has(id)) &&
    game.committedTreatmentIds.every((id) => actions.has(id)) &&
    game.differential.every((entry) => diagnoses.has(entry.diagnosisId)) &&
    (game.committedDiagnosisId === null || diagnoses.has(game.committedDiagnosisId)) &&
    game.appliedDeteriorationRuleIds.every((id) => rules.has(id))
  );
}

/** A stored `{ game, notes }` restored for `definition`, or null when it is unusable. */
export function restoreEncounter(
  stored: { game: unknown; notes?: unknown } | null | undefined,
  definition: MedicalCase,
): SavedEncounter | null {
  if (!stored || !isSavedGame(stored.game, definition.id)) return null;
  if (!encounterFitsCase(stored.game, definition)) return null;
  return { game: stored.game, notes: typeof stored.notes === "string" ? stored.notes : "" };
}

/**
 * Started and not yet finished: the student pressed Start (past the hook) and
 * has not reached the debrief. A case that was only opened is not in progress.
 */
export function isEncounterInProgress(game: GameState): boolean {
  return game.status === "active" && (game.phase === "investigate" || game.phase === "commit");
}

/**
 * Which copy of an encounter to resume: the one further along wins (the engine's
 * `sequence` grows with every event, so no device clocks are compared). On a tie
 * the browser copy is kept, as it may hold newer clinical notes.
 */
export function pickEncounter(
  local: SavedEncounter | null,
  remote: SavedEncounter | null,
): "local" | "remote" | "none" {
  if (!local && !remote) return "none";
  if (!remote) return "local";
  if (!local) return "remote";
  return remote.game.sequence > local.game.sequence ? "remote" : "local";
}
