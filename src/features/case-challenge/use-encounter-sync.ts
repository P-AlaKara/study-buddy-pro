import { useCallback, useEffect, useRef, useState } from "react";
import { loadMyCaseEncounter, saveMyCaseEncounter } from "./case-encounters.functions.js";
import type { GameState } from "./engine.js";
import { pickEncounter, restoreEncounter, type SavedEncounter } from "./encounter-validity.js";
import type { MedicalCase } from "./schema.js";
import { reportBackgroundError } from "@/lib/notify";
import { announceReward } from "@/features/gamification/announce";

const SAVE_DELAY_MS = 1500;

/**
 * Keeps the student's account copy of an encounter in step with the screen.
 *
 * Once the browser copy has been restored (`hydratedCaseId === caseDefinition.id`),
 * the account copy is fetched. If it is further along and the student has not
 * acted since the restore, it is adopted (another device got further);
 * otherwise the browser copy is pushed up. After that every change is saved,
 * debounced, and flushed when the page is hidden or the screen unmounts.
 *
 * Nothing is sent for a case that was only opened (still at the hook) unless
 * the account already holds a copy (e.g. a finished case being retried).
 * Network failures are silent: the browser copy still resumes the case.
 */
export function useEncounterSync({
  enabled,
  caseDefinition,
  hydratedCaseId,
  game,
  notes,
  onAdopt,
}: {
  enabled: boolean;
  caseDefinition: MedicalCase;
  hydratedCaseId: string | null;
  game: GameState;
  notes: string;
  onAdopt: (encounter: SavedEncounter) => void;
}) {
  const caseId = caseDefinition.id;
  const latest = useRef({ game, notes });
  const adoptRef = useRef(onAdopt);
  const remoteExists = useRef(false);
  const lastSent = useRef<{ sequence: number; notes: string; phase: string } | null>(null);
  const pending = useRef<{ caseId: string; game: GameState; notes: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);

  useEffect(() => {
    latest.current = { game, notes };
    adoptRef.current = onAdopt;
  });

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    const sent = { sequence: next.game.sequence, notes: next.notes, phase: next.game.phase };
    const previous = lastSent.current;
    if (
      previous &&
      previous.sequence === sent.sequence &&
      previous.notes === sent.notes &&
      previous.phase === sent.phase
    )
      return;
    lastSent.current = sent;
    saveMyCaseEncounter({ data: next }).then(
      (result) => {
        remoteExists.current = true;
        // The save that reaches the debrief carries the case's XP, if any.
        announceReward(result.reward);
      },
      (error) => {
        // Offline or rejected: the browser copy keeps the progress and the
        // save is retried on the next change.
        lastSent.current = previous;
        reportBackgroundError(error, "Case: save encounter", { caseId: next.caseId });
      },
    );
  }, []);

  // Compare with the account copy once the browser copy has been restored.
  useEffect(() => {
    if (!enabled || hydratedCaseId !== caseId) return;
    let cancelled = false;
    const baseline = latest.current.game;
    loadMyCaseEncounter({ data: { caseId } })
      .then((stored) => {
        if (cancelled) return;
        remoteExists.current = !!stored;
        const remote = restoreEncounter(stored, caseDefinition);
        const current = latest.current;
        const untouched = current.game === baseline;
        if (remote && untouched && pickEncounter(current, remote) === "remote") {
          lastSent.current = {
            sequence: remote.game.sequence,
            notes: remote.notes,
            phase: remote.game.phase,
          };
          adoptRef.current(remote);
          return;
        }
        if (current.game.phase !== "hook" || remoteExists.current) {
          if (remote)
            lastSent.current = {
              sequence: remote.game.sequence,
              notes: remote.notes,
              phase: remote.game.phase,
            };
          pending.current = { caseId, game: current.game, notes: current.notes };
          flush();
        }
      })
      .catch((error) => {
        // The browser copy still resumes the case; saving is retried on change.
        reportBackgroundError(error, "Case: load saved encounter", { caseId });
      })
      .finally(() => {
        if (!cancelled) setCheckedFor(caseId);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, hydratedCaseId, caseId, caseDefinition, flush]);

  // Save every change (debounced) once the comparison has run.
  useEffect(() => {
    if (!enabled || checkedFor !== caseId) return;
    if (game.phase === "hook" && !remoteExists.current) return;
    pending.current = { caseId, game, notes };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [enabled, checkedFor, caseId, game, notes, flush]);

  // Don't lose the last few seconds when the tab is hidden or the case closes.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHidden);
      flush();
    };
  }, [flush]);
}
