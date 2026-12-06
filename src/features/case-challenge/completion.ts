import type { GameState } from "./engine.js";
import { encounterFitsCase, isSavedGame } from "./encounter-validity.js";
import type { MedicalCase } from "./schema.js";

/*
 * Whether a saved encounter is a genuinely finished case, checked on the server
 * against the published case before the completion can earn XP.
 *
 * The case engine runs in the browser, so the server cannot replay every
 * decision; it checks what a real play-through always produces: a debrief the
 * engine marks complete, only actions and diagnoses that exist in this case, at
 * least one clinical action taken, an outcome consistent with the committed
 * diagnosis, and the start and outcome events on the timeline.
 */

export type CaseCompletionCheck = { ok: true } | { ok: false; reason: string };

const fail = (reason: string): CaseCompletionCheck => ({ ok: false, reason });

export function verifyCaseCompletion(game: unknown, definition: MedicalCase): CaseCompletionCheck {
  if (!isSavedGame(game, definition.id)) return fail("not_an_encounter_for_this_case");
  const state: GameState = game;
  if (state.phase !== "debrief" || state.status !== "complete" || state.outcome === null) {
    return fail("not_finished");
  }
  if (!encounterFitsCase(state, definition)) return fail("does_not_fit_case");
  if (state.completedActions.length === 0) return fail("no_clinical_actions");

  const timeline = Array.isArray(state.timeline) ? state.timeline : [];
  if (!timeline.some((event) => event?.type === "case_started")) return fail("never_started");
  if (!timeline.some((event) => event?.type === "outcome")) return fail("no_outcome");

  const committed = state.committedDiagnosisId;
  const correct = committed !== null && committed === definition.solution.diagnosisId;
  switch (state.outcome) {
    case "diagnosed":
      return correct ? { ok: true } : fail("outcome_mismatch");
    case "missed":
      return committed !== null && !correct ? { ok: true } : fail("outcome_mismatch");
    case "patient_lost":
      // Lost to deterioration (no commitment) or to a harmful committed plan.
      return { ok: true };
    default:
      return fail("unknown_outcome");
  }
}
