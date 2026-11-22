// Transcript helpers shared by the consultation screens.
import { useState } from "react";
import type { OsceState } from "../engine.js";

export interface TranscriptEntry {
  id: string;
  kind: "exchange" | "note";
  studentText?: string;
  responseText?: string;
  noteText?: string;
  /** e.g. "Guided", "Typed", "Spoken" */
  sourceLabel?: string;
  pending?: boolean;
}

export function conversationTranscript(game: OsceState): TranscriptEntry[] {
  return game.interactions.map((interaction): TranscriptEntry => {
    if (interaction.source === "nudge") {
      return { id: interaction.id, kind: "note", noteText: `Hint: ${interaction.text}` };
    }
    return {
      id: interaction.id,
      kind: "exchange",
      studentText: interaction.studentText,
      responseText: interaction.patientResponse,
      sourceLabel:
        interaction.source === "guided"
          ? "Guided"
          : interaction.source === "voice"
            ? "Spoken"
            : "Typed",
    };
  });
}

export function useConversationHistory() {
  const [open, setOpen] = useState(false);
  return { open, setOpen, show: () => setOpen(true) };
}
