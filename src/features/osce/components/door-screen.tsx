import { Bell, Clock3, DoorOpen, FileText, Mic, Stethoscope } from "lucide-react";
import { formatOsceClock } from "../engine.js";
import type { OsceInteractionFormat, OsceMode, OsceStationType } from "../schema.js";
import { useOsceTourPage } from "../tour/osce-tour.js";
import { FormatChip, StationHeaderTools, StationStepper } from "./station-chrome.js";
import { MODE_COPY, STATION_TYPE_META } from "./station-type-meta.js";

export interface DoorNote {
  type: OsceStationType;
  title: string;
  setting: string;
  candidateInstructions: string;
  stationTask: string;
  restrictions: string[];
  taskSeconds: number;
  vivaSeconds: number;
}

export function DoorScreen({
  note,
  mode,
  format,
  readingSecondsRemaining,
  entering = false,
  onSkipReading,
  onEnter,
}: {
  note: DoorNote;
  mode: OsceMode;
  format: OsceInteractionFormat;
  readingSecondsRemaining: number;
  entering?: boolean;
  onSkipReading: () => void;
  onEnter: () => void;
}) {
  const readingComplete = readingSecondsRemaining <= 0;
  const meta = STATION_TYPE_META[note.type];
  const totalMinutes = Math.round((note.taskSeconds + note.vivaSeconds) / 60);
  useOsceTourPage({ page: "door", stationType: note.type, format, mode });

  return (
    <main className="osce-shell mx-auto max-w-6xl pb-8">
      <header className="osce-room-header mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[24px] bg-card/95 px-4 py-3 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
            {MODE_COPY[mode].label} · {meta.label}
          </p>
          <p className="truncate text-sm font-black md:text-base">{note.title}</p>
        </div>
        <div className="hidden md:block">
          <StationStepper stage="door" />
        </div>
        <FormatChip format={format} />
        <div
          data-osce-tour="door-reading"
          className={`flex items-center gap-2 rounded-2xl px-3 py-1.5 shadow-inner ${readingComplete ? "bg-mint-soft" : "bg-yellow-soft"}`}
          role="timer"
          aria-live="polite"
          aria-label={`Reading time ${formatOsceClock(readingSecondsRemaining)}`}
        >
          <Clock3 className="size-4" aria-hidden="true" />
          <span className="font-mono text-xl font-black tabular-nums">
            {formatOsceClock(readingSecondsRemaining)}
          </span>
        </div>
        {!readingComplete && (
          <button
            type="button"
            onClick={onSkipReading}
            className="rounded-full px-2 py-1 text-xs font-black text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Skip reading
          </button>
        )}
        <StationHeaderTools />
      </header>

      <section className="osce-door-card clay-card overflow-hidden bg-card">
        <div className="grid md:grid-cols-[0.8fr_1.2fr]">
          <div className="relative flex min-h-64 items-center justify-center overflow-hidden bg-lavender-soft p-8">
            <div className="osce-door relative h-52 w-36 rounded-t-[5rem] rounded-b-2xl bg-pink p-3 shadow-xl">
              <div className="flex h-full items-center justify-center rounded-t-[4.3rem] rounded-b-xl bg-pink-soft shadow-inner">
                <DoorOpen className="size-14 text-pink" aria-hidden="true" />
              </div>
              <span className="absolute right-5 top-1/2 size-3 rounded-full bg-yellow shadow-sm" />
            </div>
            <span className="absolute bottom-5 left-5 right-5 truncate rounded-full bg-card/90 px-3 py-1.5 text-center text-xs font-extrabold shadow-sm">
              {note.setting}
            </span>
          </div>

          <div className="p-6 md:p-8">
            <div data-osce-tour="door-instructions">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-muted-foreground">
                Candidate instructions
              </p>
              <h1 className="mt-2 font-display text-2xl font-black md:text-3xl">{note.title}</h1>

              <p className="mt-4 text-base font-semibold leading-relaxed text-foreground/85">
                {note.candidateInstructions}
              </p>
            </div>

            <div data-osce-tour="door-task" className="mt-5 rounded-2xl bg-blue-soft p-4">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground/70">
                <FileText className="size-4" aria-hidden="true" /> Your task
              </p>
              <p className="mt-1 text-sm font-bold">{note.stationTask}</p>
              {note.restrictions.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm font-semibold text-foreground/75">
                  {note.restrictions.map((restriction) => (
                    <li key={restriction} className="flex gap-2">
                      <span
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-pink"
                        aria-hidden="true"
                      />
                      {restriction}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs font-extrabold text-muted-foreground">
              <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
                <Stethoscope className="size-3.5" aria-hidden="true" /> {meta.label}
              </span>
              <span
                data-osce-tour="door-duration"
                className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"
              >
                <Clock3 className="size-3.5" aria-hidden="true" /> {totalMinutes}-minute station
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
                Examiner questions included
              </span>
              {format === "voice" && (
                <span className="flex items-center gap-1.5 rounded-full bg-pink-soft px-3 py-1.5 text-rose-800">
                  <Mic className="size-3.5" aria-hidden="true" /> Voice
                </span>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-osce-tour="door-enter"
                onClick={onEnter}
                disabled={entering}
                className={`clay-button inline-flex items-center gap-2 bg-pink px-6 py-3 font-black text-primary-foreground disabled:opacity-60 ${readingComplete ? "osce-enter-ready" : ""}`}
              >
                <Bell className="osce-bell size-5" aria-hidden="true" />
                {entering ? "Preparing the station…" : "Enter the station"}
              </button>
              <p className="text-xs font-bold text-muted-foreground">
                Reading time is separate from the station timer.
              </p>
            </div>
          </div>
        </div>
      </section>

      <p className="mt-5 text-center text-xs font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </main>
  );
}
