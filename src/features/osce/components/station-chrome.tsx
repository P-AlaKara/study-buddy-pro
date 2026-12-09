// Shared chrome for every station stage: the sticky station header (stepper,
// format, timer, finish action, tour and quit), the right-hand sidebar
// (progress, private scratch notes, station rules) and the bottom "meet the
// examiner" bar.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Clock3,
  LogOut,
  Mic,
  NotebookPen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatOsceClock } from "../engine.js";
import { FORMAT_LABELS } from "../evaluation.js";
import type { OsceInteractionFormat, OsceMode, OsceStationType } from "../schema.js";
import { OsceTourButton } from "../tour/osce-tour.js";
import { MODE_COPY, STATION_TYPE_META } from "./station-type-meta.js";

/** Station-wide controls provided by the runner (quit discards the attempt). */
export interface StationControls {
  onQuit: () => void;
}

const StationControlsContext = createContext<StationControls | null>(null);

export const StationControlsProvider = StationControlsContext.Provider;

/**
 * Quit Station: visible but quiet, and always confirmed. The runner discards
 * the attempt, ends any voice connection and returns to station selection.
 * Below `lg` it is the "Quit" pill at the top of a live station (`pill`), or
 * the app bar's back arrow before the station starts (`back`); both ask first.
 */
export function QuitStationButton({
  variant = "default",
}: {
  variant?: "default" | "pill" | "back";
}) {
  const controls = useContext(StationControlsContext);
  const [open, setOpen] = useState(false);
  if (!controls) return null;
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {variant === "pill" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-osce-tour="station-quit"
          className="osce-quit-pill"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Quit
        </button>
      ) : variant === "back" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-osce-tour="station-quit"
          aria-label="Quit station"
          className="compact-icon-button"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-osce-tour="station-quit"
          aria-label="Quit station"
          title="Quit station"
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-black text-muted-foreground transition-colors hover:bg-pink-soft hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Quit</span>
        </button>
      )}
      <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-[28px] border-0 bg-card p-6 shadow-2xl sm:rounded-[28px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl font-black">
            Quit this station?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm font-semibold leading-relaxed">
            Your current attempt will be discarded, and all progress made during this station will
            be lost. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 gap-2 sm:space-x-0">
          <AlertDialogCancel className="clay-button h-auto rounded-full border-0 bg-muted px-5 py-2.5 text-sm font-black text-foreground hover:bg-lavender-soft">
            Continue station
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={controls.onQuit}
            className="clay-button h-auto rounded-full bg-rose-600 px-5 py-2.5 text-sm font-black text-white hover:bg-rose-700"
          >
            Quit station
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Tour + Quit, shown at the end of every station header. */
export function StationHeaderTools() {
  return (
    <div className="flex items-center gap-0.5 border-l border-border/70 pl-1.5">
      <OsceTourButton variant="compact" />
      <QuitStationButton />
    </div>
  );
}

export type StationStage = "door" | "station" | "viva";

const STAGES: Array<{ id: StationStage; label: string }> = [
  { id: "door", label: "Door" },
  { id: "station", label: "Station" },
  { id: "viva", label: "Viva" },
];

export function StationStepper({ stage }: { stage: StationStage }) {
  const activeIndex = STAGES.findIndex((entry) => entry.id === stage);
  return (
    <ol
      className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider"
      aria-label="Station progress"
    >
      {STAGES.map((entry, index) => {
        const done = index < activeIndex;
        const active = index === activeIndex;
        return (
          <li key={entry.id} className="flex items-center gap-1.5">
            {index > 0 && <span className="h-px w-4 bg-border sm:w-6" aria-hidden="true" />}
            <span
              className={`grid size-5 place-items-center rounded-full text-[9px] ${
                active
                  ? "bg-pink text-primary-foreground"
                  : done
                    ? "bg-mint text-white"
                    : "bg-muted text-muted-foreground"
              }`}
              aria-hidden="true"
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            <span className={active ? "text-foreground" : "text-muted-foreground"}>
              {entry.label}
              {active && <span className="sr-only"> (current)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function FormatChip({
  format,
  compact = false,
}: {
  format: OsceInteractionFormat;
  compact?: boolean;
}) {
  const tone =
    format === "voice"
      ? "bg-pink-soft text-rose-800"
      : format === "free_form"
        ? "bg-blue-soft text-sky-800"
        : "bg-lavender-soft text-violet-800";
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${tone}`}
    >
      {format === "voice" ? (
        <Mic className="size-3" aria-hidden="true" />
      ) : (
        <Sparkles className="size-3" aria-hidden="true" />
      )}
      {compact ? FORMAT_LABELS[format].split(" ").at(-1) : FORMAT_LABELS[format]}
    </span>
  );
}

export function StationTimer({
  seconds,
  label,
  relaxed = false,
  overtimeSeconds = 0,
}: {
  seconds: number;
  label: string;
  relaxed?: boolean;
  overtimeSeconds?: number;
}) {
  const warning = !relaxed && seconds <= 30 ? "final" : !relaxed && seconds <= 60 ? "soon" : null;
  return (
    <div
      className={`flex items-center gap-2 rounded-2xl px-3 py-1.5 shadow-inner ${
        warning === "final"
          ? "bg-pink text-primary-foreground"
          : warning === "soon"
            ? "bg-yellow-soft"
            : "bg-background/85"
      }`}
      role="timer"
      aria-label={`${label}: ${formatOsceClock(seconds)} remaining`}
    >
      <Clock3 className="size-4" aria-hidden="true" />
      <span className="font-mono text-xl font-black tabular-nums">
        {overtimeSeconds > 0 ? `+${formatOsceClock(overtimeSeconds)}` : formatOsceClock(seconds)}
      </span>
    </div>
  );
}

export function StationHeader({
  mode,
  type,
  title,
  stage,
  format,
  timer,
  action,
  tone = "default",
}: {
  mode: OsceMode;
  type: OsceStationType;
  title: string;
  stage: StationStage;
  format: OsceInteractionFormat;
  timer?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "warning" | "final";
}) {
  return (
    <header
      className={`osce-room-header sticky top-2 z-30 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[24px] px-4 py-3 shadow-lg backdrop-blur-md ${
        tone === "final"
          ? "bg-pink-soft/95"
          : tone === "warning"
            ? "bg-yellow-soft/95"
            : "bg-card/95"
      }`}
    >
      <div className="min-w-[12rem] flex-1">
        <p className="truncate text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
          {MODE_COPY[mode].label} · {STATION_TYPE_META[type].label}
        </p>
        <p className="truncate text-sm font-black md:text-base">{title}</p>
      </div>
      <div className="hidden md:block">
        <StationStepper stage={stage} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FormatChip format={format} />
        {timer && (
          <div data-osce-tour={stage === "viva" ? "viva-timer" : "station-timer"}>{timer}</div>
        )}
        {action}
        <StationHeaderTools />
      </div>
    </header>
  );
}

export function FinishButton({
  label,
  onClick,
  disabled = false,
  compact = false,
  tourId,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean | undefined;
  compact?: boolean;
  /** Tour anchor (the header's finish button is the one the tour points at). */
  tourId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-osce-tour={tourId}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-foreground font-black text-background transition-transform active:scale-95 disabled:opacity-50 ${
        compact ? "px-3.5 py-2 text-xs" : "px-5 py-3 text-sm"
      }`}
    >
      {label} <ArrowRight className="size-4" aria-hidden="true" />
    </button>
  );
}

export function MeetExaminerBar({
  vivaSeconds,
  onFinish,
  disabled,
}: {
  vivaSeconds: number;
  onFinish: () => void;
  disabled?: boolean | undefined;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs font-bold text-muted-foreground">
        The examiner viva follows the task ({Math.round(vivaSeconds / 60)} min, within station
        time).
      </p>
      <FinishButton label="Finish task · Meet examiner" onClick={onFinish} disabled={disabled} />
    </div>
  );
}

export interface ProgressItem {
  id: string;
  label: string;
  done: boolean;
}

export function ProgressChecklist({
  items,
  caption,
  bare = false,
}: {
  items: ProgressItem[];
  caption: string;
  /** Inside a bottom sheet, which supplies its own card and title. */
  bare?: boolean;
}) {
  const done = items.filter((entry) => entry.done).length;
  if (bare) {
    return (
      <div className="mt-4">
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="progress-gradient h-full rounded-full transition-[width] duration-500"
            style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-bold text-muted-foreground">
          {done} of {items.length} {caption}
        </p>
        <ul className="mt-3 space-y-2">
          {items.map((entry) => (
            <li
              key={entry.id}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold ${entry.done ? "bg-mint-soft/70" : "bg-muted/60"}`}
            >
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full ${entry.done ? "bg-mint text-white" : "border border-border bg-background"}`}
                aria-hidden="true"
              >
                {entry.done && <Check className="size-3" />}
              </span>
              <span className={entry.done ? "text-foreground" : "text-muted-foreground"}>
                {entry.label}
              </span>
              <span className="sr-only">{entry.done ? "touched" : "not yet touched"}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <section className="clay-card bg-card p-4" aria-labelledby="station-progress-title">
      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">Your station</p>
      <h2 id="station-progress-title" className="mt-0.5 text-sm font-black">
        Progress checklist
      </h2>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className="progress-gradient h-full rounded-full transition-[width] duration-500"
          style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] font-bold text-muted-foreground">
        {done} of {items.length} {caption}
      </p>
      <ul className="mt-3 space-y-1.5">
        {items.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 text-xs font-bold">
            <span
              className={`grid size-4 shrink-0 place-items-center rounded-full ${entry.done ? "bg-mint text-white" : "border border-border bg-background"}`}
              aria-hidden="true"
            >
              {entry.done && <Check className="size-2.5" />}
            </span>
            <span className={entry.done ? "text-foreground" : "text-muted-foreground"}>
              {entry.label}
            </span>
            <span className="sr-only">{entry.done ? "touched" : "not yet touched"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function readNotes(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** Private scratch notes for the current attempt (never sent or marked). */
export function ScratchNotes({
  storageKey,
  bare = false,
}: {
  storageKey: string;
  /** Inside a bottom sheet, which supplies its own card and title. */
  bare?: boolean;
}) {
  const [value, setValue] = useState("");
  useEffect(() => setValue(readNotes(storageKey)), [storageKey]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        window.sessionStorage.setItem(storageKey, value);
      } catch {
        // Notes still work for this page view.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [storageKey, value]);
  if (bare) {
    return (
      <div className="mt-4">
        <label htmlFor={`notes-${storageKey}`} className="sr-only">
          Scratch notes
        </label>
        <textarea
          id={`notes-${storageKey}`}
          value={value}
          onChange={(event) => setValue(event.target.value.slice(0, 4000))}
          placeholder="Write private notes here…"
          rows={7}
          className="w-full resize-none rounded-[20px] border-0 bg-yellow-soft p-4 text-base font-semibold leading-relaxed shadow-inner placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow"
        />
        <p className="mt-2 flex justify-between gap-3 text-xs font-bold text-muted-foreground">
          <span>Private to you. Notes are never marked.</span>
          <span className="tabular-nums">{value.length}/4000</span>
        </p>
      </div>
    );
  }
  return (
    <section className="clay-card bg-card p-4">
      <label htmlFor={`notes-${storageKey}`} className="flex items-center gap-2 text-sm font-black">
        <NotebookPen className="size-4 text-amber-700" aria-hidden="true" /> Scratch notes
      </label>
      <textarea
        id={`notes-${storageKey}`}
        value={value}
        onChange={(event) => setValue(event.target.value.slice(0, 4000))}
        placeholder="Write private notes here…"
        rows={5}
        className="mt-3 w-full resize-y rounded-2xl border-0 bg-yellow-soft p-3 text-xs font-semibold leading-relaxed shadow-inner placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow"
      />
      <p className="mt-2 text-[10px] font-bold text-muted-foreground">
        Private to you. Notes are never marked.
      </p>
    </section>
  );
}

export function StationRules({
  mode,
  taskSeconds,
  vivaSeconds,
  bare = false,
}: {
  mode: OsceMode;
  taskSeconds: number;
  vivaSeconds: number;
  /** Inside the Tips sheet: a lighter panel without the card. */
  bare?: boolean;
}) {
  const rules = [
    `Task + viva = ${Math.round((taskSeconds + vivaSeconds) / 60)} minutes`,
    "The examiner viva is part of the station",
    mode === "learn"
      ? "Coaching appears as you go"
      : mode === "practice"
        ? "Up to three hints, which cost marks; feedback at the end"
        : "No hints; feedback after the station",
  ];
  return (
    <section className={bare ? "rounded-[22px] bg-muted/60 p-4" : "clay-card bg-card p-4"}>
      <h2 className="flex items-center gap-2 text-sm font-black">
        <ShieldCheck className="size-4 text-mint" aria-hidden="true" /> Station rules
      </h2>
      <ul className="mt-3 space-y-2 text-xs font-bold text-muted-foreground">
        {rules.map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-pink" aria-hidden="true" />
            {rule}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SpeechBubble({
  eyebrow,
  children,
  tone = "mint",
  live = false,
}: {
  eyebrow: string;
  children: ReactNode;
  tone?: "mint" | "pink" | "lavender";
  live?: boolean;
}) {
  const eyebrowTone =
    tone === "pink" ? "text-pink" : tone === "lavender" ? "text-lavender" : "text-mint";
  return (
    <div
      className="osce-patient-bubble case-speech-bubble rounded-[26px] bg-card p-4 md:p-5"
      aria-live={live ? "polite" : undefined}
    >
      <p className={`text-[10px] font-black uppercase tracking-[0.16em] ${eyebrowTone}`}>
        {eyebrow}
      </p>
      <div className="mt-2 text-sm font-bold leading-relaxed md:text-base">{children}</div>
    </div>
  );
}
