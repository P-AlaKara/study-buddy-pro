// Screen 3: configure the attempt (session mode + interaction format) before
// reading the door note. Formats that need an AI connection are labelled, and
// unavailable ones explain why and point back to Guided.
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Keyboard,
  ListChecks,
  Mic,
  Sparkles,
  Stethoscope,
  Timer,
  WifiOff,
} from "lucide-react";
import { stationTiming, supportedFormats, type AnyOsceStation } from "../catalog.js";
import type { OsceInteractionFormat, OsceMode } from "../schema.js";
import { useOsceAiAvailability } from "../use-osce-data.js";
import { MODE_COPY, STATION_TYPE_META } from "./station-type-meta.js";

const FORMAT_CARDS: Record<
  OsceInteractionFormat,
  { label: string; detail: string; icon: typeof Mic; ai: boolean }
> = {
  guided: {
    label: "Guided",
    detail: "Choose from prepared prompts and answers. Works without AI.",
    icon: ListChecks,
    ai: false,
  },
  free_form: {
    label: "Free-form",
    detail: "Type in your own words. Uses an AI connection.",
    icon: Keyboard,
    ai: true,
  },
  voice: {
    label: "Live voice",
    detail: "Speak with the patient naturally. Uses AI and your microphone.",
    icon: Mic,
    ai: true,
  },
};

const MODE_ICONS: Record<OsceMode, typeof BookOpen> = {
  learn: BookOpen,
  practice: Stethoscope,
  exam: Timer,
};

export function StationSetup({
  station,
  mode,
  format,
  onModeChange,
  onFormatChange,
  onStart,
}: {
  station: AnyOsceStation;
  mode: OsceMode;
  format: OsceInteractionFormat;
  onModeChange: (mode: OsceMode) => void;
  onFormatChange: (format: OsceInteractionFormat) => void;
  onStart: () => void;
}) {
  const meta = STATION_TYPE_META[station.type];
  const timing = stationTiming(station);
  const availability = useOsceAiAvailability();
  const formats = supportedFormats(station);
  const status = (candidate: OsceInteractionFormat) => {
    if (candidate === "guided") return { available: true, reason: null as string | null };
    if (availability.isLoading) return { available: false, reason: "Checking availability…" };
    if (availability.isError || !availability.data) {
      return { available: false, reason: "AI practice can't be reached. Guided still works." };
    }
    return availability.data[candidate];
  };
  const selectedStatus = status(format);
  const canStart = selectedStatus.available;

  return (
    <main className="mx-auto max-w-6xl space-y-4 pb-8">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1 text-xs font-black text-muted-foreground"
      >
        <Link to="/osce" className="hover:text-foreground">
          OSCE
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <Link
          to="/osce/library/$stationType"
          params={{ stationType: station.type }}
          className="hover:text-foreground"
        >
          {meta.label}
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="text-foreground">{station.title}</span>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="clay-card bg-card p-5 md:p-7" aria-labelledby="setup-title">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
            {station.scenario.specialty} · {station.scenario.difficulty} · {meta.label}
          </p>
          <h1 id="setup-title" className="mt-1 text-2xl font-black md:text-3xl">
            {station.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-muted-foreground">
            {station.scenario.summary}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-black">
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5">
              <Clock3 className="size-3.5" aria-hidden="true" />{" "}
              {Math.round(timing.totalSeconds / 60)} minutes
            </span>
            <span className="rounded-full bg-muted px-3 py-1.5">
              {Math.round(timing.readingSeconds / 60)}-min reading
            </span>
            <span className="rounded-full bg-yellow-soft px-3 py-1.5">3 viva questions</span>
            <span className="rounded-full bg-mint-soft px-3 py-1.5 text-emerald-800">
              Guided works without AI
            </span>
          </div>

          <fieldset className="mt-7">
            <legend className="text-sm font-black">Choose your interaction</legend>
            <div
              className={`mt-3 grid gap-3 ${formats.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
            >
              {formats.map((candidate) => {
                const card = FORMAT_CARDS[candidate];
                const Icon = card.icon;
                const state = status(candidate);
                const selected = candidate === format;
                return (
                  <label
                    key={candidate}
                    className={`relative flex cursor-pointer flex-col gap-1.5 rounded-[20px] border-2 p-4 transition-all focus-within:ring-2 focus-within:ring-pink ${
                      selected
                        ? "border-pink bg-pink-soft shadow-sm"
                        : "border-transparent bg-muted hover:bg-lavender-soft"
                    } ${state.available ? "" : "opacity-70"}`}
                  >
                    <input
                      type="radio"
                      name="interaction-format"
                      value={candidate}
                      checked={selected}
                      onChange={() => onFormatChange(candidate)}
                      className="sr-only"
                    />
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-black">
                        <Icon className="size-4" aria-hidden="true" /> {card.label}
                      </span>
                      {card.ai ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-violet-800">
                          <Sparkles className="size-3" aria-hidden="true" /> AI
                        </span>
                      ) : (
                        <span className="rounded-full bg-card px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-800">
                          Offline-ready
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-semibold leading-relaxed text-muted-foreground">
                      {card.detail}
                    </span>
                    {!state.available && state.reason && (
                      <span className="mt-1 flex items-center gap-1 text-[11px] font-bold text-rose-800">
                        <WifiOff className="size-3.5" aria-hidden="true" /> {state.reason}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="text-sm font-black">Session style</legend>
            <div
              className="mt-3 inline-flex flex-wrap rounded-full bg-muted p-1 shadow-inner"
              role="radiogroup"
              aria-label="Session style"
            >
              {(["learn", "practice", "exam"] as const).map((candidate) => {
                const Icon = MODE_ICONS[candidate];
                return (
                  <button
                    key={candidate}
                    type="button"
                    role="radio"
                    aria-checked={mode === candidate}
                    onClick={() => onModeChange(candidate)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                      mode === candidate
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" aria-hidden="true" /> {MODE_COPY[candidate].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs font-bold text-muted-foreground">{MODE_COPY[mode].detail}</p>
          </fieldset>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              disabled={!canStart}
              className="clay-button inline-flex items-center gap-2 bg-pink px-6 py-3 text-sm font-black text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {format === "voice" ? "Set up voice" : "Read candidate instructions"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            {!canStart && format !== "guided" && (
              <button
                type="button"
                onClick={() => onFormatChange("guided")}
                className="rounded-full px-3 py-2 text-xs font-black text-pink underline-offset-4 hover:underline"
              >
                Use Guided instead
              </button>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="clay-card bg-card p-5" aria-labelledby="structure-title">
            <h2 id="structure-title" className="text-sm font-black">
              Station structure
            </h2>
            <ol className="mt-3 space-y-3">
              {[
                [
                  "Outside the room",
                  `Read candidate instructions · ${Math.round(timing.readingSeconds / 60)} min`,
                ],
                [
                  "Perform the station",
                  `${meta.shortLabel} task · ${Math.round(timing.taskSeconds / 60)} min`,
                ],
                [
                  "Examiner viva",
                  `3 follow-up questions · ${Math.round(timing.vivaSeconds / 60)} min`,
                ],
                ["Marks & debrief", "Rubric, key omissions and retry"],
              ].map(([title, detail], index) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-mint-soft text-[11px] font-black text-emerald-800">
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-xs font-black">{title}</span>
                    <span className="block text-[11px] font-bold text-muted-foreground">
                      {detail}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="clay-card bg-card p-5" aria-labelledby="objectives-title">
            <h2 id="objectives-title" className="text-sm font-black">
              Learning objectives
            </h2>
            <ul className="mt-3 space-y-2">
              {station.scenario.objectives.map((objective) => (
                <li key={objective} className="flex gap-2 text-xs font-bold text-muted-foreground">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-mint" aria-hidden="true" />{" "}
                  {objective}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
