import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import {
  assessStabilityAlert,
  MONITOR_VITALS,
  stabilityGuidance,
  type MonitorVital,
  type StabilityAssessment,
  type StabilityGuidance,
  type StabilityLevel,
} from "../stability.js";

/** How long the attention cue (ring ripples on the monitor and the chip) runs. */
const CUE_MS = 4200;

export interface StabilityView {
  assessment: StabilityAssessment;
  level: StabilityLevel;
  /**
   * Set (to a fresh number) when the patient becomes unstable or gets worse,
   * for a few seconds; null otherwise. Use it as a React key to replay the cue.
   */
  cue: number | null;
  /** The stabilisation prompt to show, or null. */
  guidance: (StabilityGuidance & { key: string }) | null;
  /** Hide the current prompt until the patient's situation changes. */
  hideGuidance: () => void;
  /** Screen-reader text for the latest change; `urgent` goes to the assertive region. */
  announcement: { id: number; text: string; urgent: boolean };
}

const VITAL_WORDS: Record<MonitorVital, string> = {
  hr: "heart rate",
  bp: "blood pressure",
  rr: "breathing rate",
  spo2: "oxygen saturation",
  temp: "temperature",
};

function criticalReadings(assessment: StabilityAssessment): string {
  const parts = MONITOR_VITALS.filter((key) => assessment.vitals[key].severity === "critical").map(
    (key) => `${VITAL_WORDS[key]} critically ${assessment.vitals[key].direction ?? "abnormal"}`,
  );
  if (parts.length === 0) return "";
  const sentence = parts.join(", ");
  return `${sentence[0]!.toUpperCase()}${sentence.slice(1)}.`;
}

/** What the student last saw, so only real changes cue or announce anything. */
interface Seen {
  caseId: string;
  sequence: number;
  key: string | null;
  episode: number;
  escalations: number;
}

/**
 * Turns the engine's stability into encounter behaviour: a short attention
 * cue when the patient first becomes unstable (including on arrival) or gets
 * worse, a prompt that stays until the patient improves or the student hides
 * it, and screen-reader announcements. Nothing here pauses the case, changes
 * time or acts for the student. Prompts appear only while investigating.
 */
export function useStabilityAlert(game: GameState, caseDefinition: MedicalCase): StabilityView {
  const alert = useMemo(() => assessStabilityAlert(game, caseDefinition), [game, caseDefinition]);
  const { assessment, episode } = alert;
  const active = game.status === "active" && game.phase === "investigate";
  const guidance = episode ? stabilityGuidance(episode) : null;
  // A new key is a new situation: a new critical stretch, the patient getting
  // worse, or a different message (e.g. still unstable after treatment).
  const key = episode && guidance ? `${episode.index}:${episode.escalations}:${guidance.id}` : null;

  const [cue, setCue] = useState<number | null>(null);
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState({ id: 0, text: "", urgent: false });
  const seen = useRef<Seen | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (cue === null) return;
    const timer = setTimeout(() => setCue(null), CUE_MS);
    return () => clearTimeout(timer);
  }, [cue]);

  useEffect(() => {
    let before = seen.current;
    // Another case, a retry or a fresh encounter: start from a clean slate.
    if (!before || before.caseId !== game.caseId || game.sequence < before.sequence) {
      before = {
        caseId: game.caseId,
        sequence: game.sequence,
        key: null,
        episode: 0,
        escalations: 0,
      };
      setHiddenKey(null);
      setCue(null);
    }
    if (!active) {
      // Handover or the commit dialog: remember where we were, so returning to
      // the investigation does not replay an alert the student already had.
      seen.current = { ...before, sequence: game.sequence };
      return;
    }
    seen.current = {
      caseId: game.caseId,
      sequence: game.sequence,
      key,
      episode: episode?.index ?? before.episode,
      escalations: episode?.escalations ?? 0,
    };
    if (key === before.key) return;

    const announce = (text: string, urgent: boolean) => {
      counter.current += 1;
      setAnnouncement({ id: counter.current, text, urgent });
    };
    if (episode && guidance) {
      const worse =
        before.key === null ||
        episode.index !== before.episode ||
        episode.escalations > before.escalations;
      if (worse) {
        counter.current += 1;
        setCue(counter.current);
      }
      announce(`${guidance.body} ${worse ? criticalReadings(assessment) : ""}`.trim(), worse);
    } else if (before.key !== null) {
      announce(
        assessment.level === "stable"
          ? "The patient is no longer unstable. Vital signs are back in range."
          : "The patient is no longer unstable but still needs attention.",
        false,
      );
    }
    // `episode`, `guidance` and `assessment` are summarised by `key` and `active`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, game.caseId, game.sequence]);

  return {
    assessment,
    level: assessment.level,
    cue,
    guidance: active && key && guidance && hiddenKey !== key ? { ...guidance, key } : null,
    hideGuidance: () => setHiddenKey(key),
    announcement,
  };
}
