import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  Bell,
  ClipboardCheck,
  DoorOpen,
  MessageSquareQuote,
  Mic,
  Timer,
} from "lucide-react";
import { StudySpecialtyPicker } from "@/components/study-specialty-picker";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { OSCE_SCENARIOS, scenariosOfType } from "@/features/osce/catalog";
import { OsceScenarioResults } from "@/features/osce/components/scenario-results";
import { OsceStationTypeFilter } from "@/features/osce/components/station-type-filter";
import {
  STATION_TYPE_META,
  STATION_TYPE_ORDER,
} from "@/features/osce/components/station-type-meta";
import {
  OSCE_SPECIALTY_OPTIONS,
  osceScenariosBySpecialty,
} from "@/features/osce/study-specialties";
import { OsceTourButton, useOsceTourPage } from "@/features/osce/tour/osce-tour";
import { useLocalOsceProgress, useOsceAttemptSummaries } from "@/features/osce/use-osce-data";

export const Route = createFileRoute("/osce/")({
  head: () => ({
    meta: [
      { title: "OSCE practice | Jua" },
      {
        name: "description",
        content:
          "Practise five OSCE station types with door notes, timed tasks, examiner vivas and rubric-based feedback.",
      },
    ],
  }),
  component: OsceHub,
});

const SEQUENCE = [
  { icon: DoorOpen, title: "Door note", detail: "Read the candidate instructions" },
  { icon: Bell, title: "Station task", detail: "Interview, interpret or present" },
  { icon: MessageSquareQuote, title: "Examiner viva", detail: "Three follow-up questions" },
  { icon: ClipboardCheck, title: "Marks & feedback", detail: "Rubric marksheet and debrief" },
];

function OsceHub() {
  const { specialty } = Route.useSearch();
  const navigate = Route.useNavigate();
  useOsceTourPage({ page: "hub" });
  return (
    <main className="osce-hub mx-auto max-w-6xl space-y-6 pb-8">
      <StudySpecialtyPicker
        view="osce"
        options={OSCE_SPECIALTY_OPTIONS}
        total={OSCE_SCENARIOS.length}
        specialty={specialty}
        onChange={(value) =>
          void navigate({ search: { specialty: value, difficulty: undefined }, resetScroll: false })
        }
      />
      {specialty ? <SpecialtyScenarios specialty={specialty} /> : <OsceOverview />}
      <OsceSequence />
      <p className="text-center text-xs font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </main>
  );
}

function SpecialtyScenarios({ specialty }: { specialty: string }) {
  const { difficulty } = Route.useSearch();
  const navigate = Route.useNavigate();
  const scenarios = osceScenariosBySpecialty(specialty);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <OsceStationTypeFilter scenarios={scenarios} />
        <OsceTourButton />
      </div>
      <OsceScenarioResults
        title={`${specialty} OSCEs`}
        scenarios={scenarios}
        difficulty={difficulty}
        onDifficultyChange={(value) =>
          void navigate({ search: { specialty, difficulty: value }, resetScroll: false })
        }
        showStationType
      />
    </div>
  );
}

function OsceOverview() {
  const local = useLocalOsceProgress();
  const summaries = useOsceAttemptSummaries();
  const attempted = new Set([
    ...Object.keys(local.stations),
    ...(summaries.data ?? []).map((summary) => summary.stationId),
  ]);
  const completedCount = OSCE_SCENARIOS.filter((station) => attempted.has(station.id)).length;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section
          className="clay-card relative overflow-hidden bg-gradient-to-br from-pink-soft via-lavender-soft to-blue-soft p-6 md:p-8"
          aria-labelledby="osce-title"
        >
          {/* Right padding keeps the copy clear of Dr. Ambrose where he's shown. */}
          <div className="relative z-10 max-w-xl sm:pr-32 md:pr-40 xl:pr-0">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">
              OSCE · Clinical skills lab
            </p>
            <h2 id="osce-title" className="mt-2 text-3xl font-black leading-tight md:text-4xl">
              Develop clinical confidence through structured OSCE practice.
            </h2>
            <p className="mt-3 text-sm font-semibold leading-relaxed text-foreground/75">
              Five station types with realistic door notes, timed tasks, an examiner viva and
              rubric-based marksheets — built for clinical students preparing for OSCEs.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href="#station-types"
                className="clay-button inline-flex items-center gap-2 bg-foreground px-5 py-3 text-sm font-black text-background"
              >
                Explore stations <ArrowDown className="size-4" aria-hidden="true" />
              </a>
              <OsceTourButton variant="hero" />
            </div>
          </div>
          <div
            className="pointer-events-none absolute -bottom-4 right-3 hidden w-36 sm:block md:w-44"
            aria-hidden="true"
          >
            <DrAmbrose expression="encouraging" />
          </div>
        </section>

        <aside className="clay-card flex flex-col justify-between bg-mint-soft p-5">
          <div>
            <span className="inline-flex rounded-full bg-card px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-800">
              Practice-ready
            </span>
            <p className="mt-3 text-3xl font-black">{OSCE_SCENARIOS.length} scenarios</p>
            <p className="text-sm font-bold text-muted-foreground">Across 5 station types</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-black">
            <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1">
              <Timer className="size-3.5" aria-hidden="true" /> Timed stations
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1">
              <Mic className="size-3.5" aria-hidden="true" /> Voice role-play
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1">
              <MessageSquareQuote className="size-3.5" aria-hidden="true" /> Examiner viva
            </span>
          </div>
          <p className="mt-4 text-xs font-black text-emerald-800">
            {completedCount
              ? `${completedCount} of ${OSCE_SCENARIOS.length} scenarios attempted`
              : "Pick a station type to begin"}
          </p>
        </aside>
      </div>

      <section id="station-types" aria-labelledby="station-types-title" className="scroll-mt-24">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">
          Choose your station type
        </p>
        <h2 id="station-types-title" className="mt-1 text-2xl font-black">
          What would you like to practise?
        </h2>
        <div data-osce-tour="hub-types" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {STATION_TYPE_ORDER.map((type) => {
            const meta = STATION_TYPE_META[type];
            const Icon = meta.icon;
            const scenarios = scenariosOfType(type);
            const done = scenarios.filter((station) => attempted.has(station.id)).length;
            return (
              <Link
                key={type}
                to="/osce/library/$stationType"
                params={{ stationType: type }}
                className="clay-card group flex flex-col bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
              >
                <span className={`grid h-20 place-items-center rounded-[20px] ${meta.tile}`}>
                  <Icon className="size-9" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-sm font-black leading-snug">{meta.label}</h3>
                <p className="mt-1 flex-1 text-xs font-semibold leading-relaxed text-muted-foreground">
                  {meta.description}
                </p>
                <p className="mt-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  {scenarios.length} scenarios · Viva included
                </p>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                  aria-label={`${done} of ${scenarios.length} attempted`}
                >
                  <div
                    className="progress-gradient h-full rounded-full"
                    style={{ width: `${(done / Math.max(1, scenarios.length)) * 100}%` }}
                  />
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-black text-pink">
                  View scenarios{" "}
                  <ArrowRight
                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}

function OsceSequence() {
  return (
    <section
      data-osce-tour="hub-sequence"
      className="clay-card bg-card p-5 md:p-6"
      aria-labelledby="sequence-title"
    >
      <h2 id="sequence-title" className="text-sm font-black">
        Mirrors the real OSCE sequence
      </h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SEQUENCE.map(({ icon: Icon, title, detail }, index) => (
          <li key={title} className="flex items-center gap-3 rounded-[20px] bg-muted/60 p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-pink-soft text-rose-800">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[10px] font-black uppercase tracking-wider text-pink">
                Step {index + 1}
              </span>
              <span className="block text-sm font-black">{title}</span>
              <span className="block text-[11px] font-bold text-muted-foreground">{detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
