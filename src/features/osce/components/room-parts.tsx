// Pieces shared by the desktop and compact station rooms.
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { OsceState } from "../engine.js";
import type { OsceInteractionFormat, OsceMode, OsceStation } from "../schema.js";
import { OsceTourButton } from "../tour/osce-tour.js";
import { FormatChip, StationRules } from "./station-chrome.js";
import { MODE_COPY } from "./station-type-meta.js";

export const EXPRESSION_LABEL: Record<string, string> = {
  neutral: "Calm",
  guarded: "Guarded",
  anxious: "Anxious",
  in_pain: "In pain",
  relieved: "Relieved",
  tearful: "Tearful",
  worried: "Worried",
  irritated: "Irritated",
};

/** Animate the patient's mouth briefly while a new reply is "spoken". */
export function useSpeakingPulse(line: string, busy: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (busy || !line) return;
    setSpeaking(true);
    const timer = setTimeout(() => setSpeaking(false), Math.min(4200, 600 + line.length * 38));
    return () => clearTimeout(timer);
  }, [busy, line]);
  return speaking;
}

export function LearnChecklist({
  game,
  station,
  bare = false,
}: {
  game: OsceState;
  station: OsceStation;
  /** Inside a bottom sheet, which supplies its own card and title. */
  bare?: boolean;
}) {
  const penalties = new Set(game.checklistPenalties.map((penalty) => penalty.checklistItemId));
  const items = station.checklist.map((item) => {
    const found = Boolean(game.checklistAchievements[item.id]);
    const penalised = penalties.has(item.id);
    return (
      <div
        key={item.id}
        className={`flex items-start gap-2 rounded-2xl p-2 font-bold ${bare ? "text-sm" : "text-[11px]"} ${
          found && !penalised
            ? "bg-card text-foreground shadow-sm"
            : "bg-background/55 text-muted-foreground"
        }`}
      >
        <span
          className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${
            found && !penalised ? "bg-mint text-white" : "bg-muted"
          }`}
          aria-hidden="true"
        >
          {found && !penalised && <Check className="size-3" />}
        </span>
        <span className={penalised ? "line-through" : ""}>{item.label}</span>
        <span className="sr-only">
          {found && !penalised ? "Completed" : penalised ? "Penalised" : "Not completed"}
        </span>
      </div>
    );
  });
  if (bare) {
    return <div className="mt-4 space-y-2 rounded-[22px] bg-mint-soft p-3">{items}</div>;
  }
  return (
    <aside className="clay-card h-fit bg-mint-soft p-4">
      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-800">
        Learn checklist
      </p>
      <h2 className="mt-1 text-sm font-black">Your live structure</h2>
      <p className="mt-1 text-[11px] font-bold text-muted-foreground">
        A crossed item was undermined by poor technique.
      </p>
      <div className="mt-3 max-h-[52dvh] space-y-1.5 overflow-y-auto pr-1">{items}</div>
    </aside>
  );
}

/**
 * The compact layout's Tips sheet: the hint / coach-tip allowance (when the
 * session style has one), the session style and format, the station rules and
 * the guided tour.
 */
export function TipsSheetContent({
  mode,
  format,
  hint,
  note,
  taskSeconds,
  vivaSeconds,
  close,
}: {
  mode: OsceMode;
  format: OsceInteractionFormat;
  /** A HintPanel, or null when this station / session style has no hints. */
  hint: React.ReactNode;
  /** Shown instead of a hint panel (e.g. Learn task stations' teaching points). */
  note?: string | undefined;
  taskSeconds: number;
  vivaSeconds: number;
  close: () => void;
}) {
  return (
    <div className="mt-4 space-y-3">
      {hint ??
        (mode === "exam" ? (
          <p className="rounded-[22px] bg-muted/60 p-4 text-sm font-bold text-muted-foreground">
            Hints are off in Exam mode. Feedback comes after the station.
          </p>
        ) : note ? (
          <p className="rounded-[22px] bg-mint-soft p-4 text-sm font-bold leading-relaxed">
            {note}
          </p>
        ) : null)}
      <div className="rounded-[22px] bg-muted/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-card px-2.5 py-1 text-[10px] font-black uppercase tracking-wider shadow-sm">
            {MODE_COPY[mode].label}
          </span>
          <FormatChip format={format} />
        </div>
        <p className="mt-2 text-xs font-bold leading-relaxed text-muted-foreground">
          {MODE_COPY[mode].detail}
        </p>
      </div>
      <StationRules mode={mode} taskSeconds={taskSeconds} vivaSeconds={vivaSeconds} bare />
      {/* The tour spotlights the station itself, so the sheet closes first. */}
      <div className="flex justify-center pt-1" onClickCapture={close}>
        <OsceTourButton className="min-h-11 px-5 text-sm" />
      </div>
      <p className="pt-1 text-center text-[11px] font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </div>
  );
}
