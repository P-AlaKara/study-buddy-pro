import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronRight, Clock3, Mic, Sparkles } from "lucide-react";
import {
  scenariosOfType,
  specialtiesOf,
  stationTiming,
  supportedFormats,
} from "@/features/osce/catalog";
import { FORMAT_LABELS } from "@/features/osce/evaluation";
import { bestStationResult } from "@/features/osce/progress";
import {
  MODE_COPY,
  STATION_TYPE_META,
  isOsceStationType,
} from "@/features/osce/components/station-type-meta";
import {
  OSCE_DIFFICULTIES,
  type OsceDifficulty,
  type OsceMode,
  type OsceStationType,
} from "@/features/osce/schema";
import { OsceTourButton, useOsceTourPage } from "@/features/osce/tour/osce-tour";
import { useLocalOsceProgress, useOsceAttemptSummaries } from "@/features/osce/use-osce-data";

export const Route = createFileRoute("/osce/library/$stationType")({
  beforeLoad: ({ params }) => {
    if (!isOsceStationType(params.stationType)) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "OSCE scenarios | Medley" },
      { name: "description", content: "Choose an OSCE scenario by specialty and difficulty." },
    ],
  }),
  component: ScenarioLibrary,
});

const DIFFICULTY_LABEL: Record<OsceDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

function ScenarioLibrary() {
  const { stationType } = Route.useParams();
  const type = stationType as OsceStationType;
  const meta = STATION_TYPE_META[type];
  const Icon = meta.icon;
  const scenarios = scenariosOfType(type);
  const specialties = specialtiesOf(type);
  const [difficulty, setDifficulty] = useState<OsceDifficulty | "all">("all");
  const [specialty, setSpecialty] = useState<string>("all");
  const local = useLocalOsceProgress();
  const summaries = useOsceAttemptSummaries();
  const voiceSupported = scenarios[0] ? supportedFormats(scenarios[0]).includes("voice") : false;
  const durations = scenarios.map((station) =>
    Math.round(stationTiming(station).totalSeconds / 60),
  );
  const minMinutes = Math.min(...durations);
  const maxMinutes = Math.max(...durations);

  useOsceTourPage({ page: "library", stationType: type });

  const visible = scenarios.filter(
    (station) =>
      (difficulty === "all" || station.scenario.difficulty === difficulty) &&
      (specialty === "all" || station.scenario.specialty === specialty),
  );

  return (
    <main className="mx-auto max-w-6xl space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1 text-xs font-black text-muted-foreground"
        >
          <Link to="/osce" className="hover:text-foreground">
            OSCE
          </Link>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="text-foreground">{meta.label}</span>
        </nav>
        <OsceTourButton />
      </div>

      <section
        className={`clay-card relative overflow-hidden bg-gradient-to-br p-6 md:p-8 ${meta.hero}`}
        aria-labelledby="library-title"
      >
        <div className="relative z-10 max-w-2xl">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">
            Station type · {scenarios.length} scenarios
          </p>
          <h1 id="library-title" className="mt-1 text-3xl font-black">
            {meta.label}
          </h1>
          <p className="mt-2 text-sm font-semibold text-foreground/75">{meta.description}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-black">
            <span className="inline-flex items-center gap-1 rounded-full bg-card/85 px-3 py-1.5">
              <Clock3 className="size-3.5" aria-hidden="true" />{" "}
              {minMinutes === maxMinutes ? minMinutes : `${minMinutes}–${maxMinutes}`} min
            </span>
            <span className="rounded-full bg-card/85 px-3 py-1.5">3 viva questions</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-card/85 px-3 py-1.5">
              <Sparkles className="size-3.5" aria-hidden="true" /> Guided and Free-form
              {voiceSupported && (
                <>
                  {" "}
                  · <Mic className="size-3.5" aria-hidden="true" /> Voice
                </>
              )}
            </span>
          </div>
        </div>
        <span
          className={`absolute -right-6 -top-6 hidden size-44 place-items-center rounded-full opacity-70 sm:grid ${meta.tile}`}
          aria-hidden="true"
        >
          <Icon className="size-20" />
        </span>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="choose-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="choose-title" className="text-lg font-black">
              Choose a scenario
            </h2>
            <div data-osce-tour="library-filters" className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-full bg-muted p-1 shadow-inner"
                role="group"
                aria-label="Filter by difficulty"
              >
                {(["all", ...OSCE_DIFFICULTIES] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={difficulty === value}
                    onClick={() => setDifficulty(value)}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-black transition-all ${difficulty === value ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {value === "all" ? "All" : DIFFICULTY_LABEL[value]}
                  </button>
                ))}
              </div>
              {specialties.length > 1 && (
                <label className="flex items-center gap-1.5 text-[11px] font-black text-muted-foreground">
                  Specialty
                  <select
                    value={specialty}
                    onChange={(event) => setSpecialty(event.target.value)}
                    className="rounded-full border-0 bg-muted px-3 py-1.5 text-[11px] font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
                  >
                    <option value="all">All</option>
                    {specialties.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          <ul data-osce-tour="library-list" className="mt-4 space-y-3">
            {visible.map((station, position) => {
              const best = bestStationResult(local.stations[station.id]);
              const server = summaries.data?.find((summary) => summary.stationId === station.id);
              const attempts = Math.max(
                local.stations[station.id]?.attempts ?? 0,
                server?.attempts ?? 0,
              );
              const bestPercent = Math.max(
                best?.result.bestPercent ?? -1,
                server?.bestPercent ?? -1,
              );
              const [bestMode, bestFormat] =
                best && best.result.bestPercent >= (server?.bestPercent ?? -1)
                  ? best.key.split(":")
                  : [server?.bestMode, server?.bestFormat];
              return (
                <li key={station.id} data-osce-tour={position === 0 ? "library-card" : undefined}>
                  <Link
                    to="/osce/$stationId"
                    params={{ stationId: station.id }}
                    className="clay-card group grid gap-3 bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-5"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-black">{station.title}</h3>
                      <p className="mt-1 text-xs font-semibold leading-relaxed text-muted-foreground">
                        {station.scenario.summary}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-black">
                        <span className="rounded-full bg-blue-soft px-2.5 py-1">
                          {station.scenario.specialty}
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          {station.scenario.system}
                        </span>
                        <span className="rounded-full bg-lavender-soft px-2.5 py-1">
                          {DIFFICULTY_LABEL[station.scenario.difficulty]}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
                          <Clock3 className="size-3" aria-hidden="true" />{" "}
                          {Math.round(stationTiming(station).totalSeconds / 60)} min
                        </span>
                        <span className="rounded-full bg-mint-soft px-2.5 py-1 text-emerald-800">
                          Viva included
                        </span>
                      </div>
                      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                        {station.scenario.objectives.slice(0, 3).map((objective) => (
                          <li
                            key={objective}
                            className="flex gap-1.5 text-[11px] font-bold text-muted-foreground"
                          >
                            <Check
                              className="mt-0.5 size-3 shrink-0 text-mint"
                              aria-hidden="true"
                            />{" "}
                            {objective}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-row items-center justify-between gap-3 md:flex-col md:items-end">
                      <p className="text-[11px] font-black text-muted-foreground">
                        {attempts
                          ? `Best ${bestPercent}%${bestMode ? ` · ${MODE_COPY[bestMode as OsceMode]?.label ?? ""}` : ""}${bestFormat && bestFormat !== "legacy" ? ` · ${FORMAT_LABELS[bestFormat as keyof typeof FORMAT_LABELS] ?? ""}` : ""} · ${attempts} attempt${attempts === 1 ? "" : "s"}`
                          : "Not attempted"}
                      </p>
                      <span className="clay-button inline-flex items-center gap-1 bg-pink px-4 py-2 text-xs font-black text-primary-foreground">
                        View station <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!visible.length && (
            <p className="mt-4 rounded-2xl bg-muted p-5 text-center text-sm font-bold text-muted-foreground">
              No scenarios match these filters yet.
            </p>
          )}
        </section>

        <aside className="space-y-4">
          <section className="clay-card bg-lavender-soft p-5">
            <h2 className="text-sm font-black">What you'll be assessed on</h2>
            <ul className="mt-3 space-y-2">
              {[...meta.assessed, "Examiner viva"].map((entry) => (
                <li key={entry} className="flex gap-2 text-xs font-bold">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-violet-700" aria-hidden="true" />{" "}
                  {entry}
                </li>
              ))}
            </ul>
          </section>
          <section className="clay-card bg-card p-5">
            <h2 className="text-sm font-black">What to expect</h2>
            <p className="mt-2 text-xs font-semibold leading-relaxed text-muted-foreground">
              Every station starts with a door note. You complete a focused task, answer three
              examiner follow-up questions, then receive a rubric-based debrief with marks,
              strengths and the points you missed.
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}
