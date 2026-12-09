import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Mic,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { SpecialtyTabs } from "@/components/specialty-tabs";
import { stationTiming, supportedFormats } from "@/features/osce/catalog";
import { OsceAppBar } from "@/features/osce/components/compact-chrome";
import { DIFFICULTY_LABEL, OsceScenarioResults } from "@/features/osce/components/scenario-results";
import {
  OsceStationTypeFilter,
  OsceStationTypeList,
} from "@/features/osce/components/station-type-filter";
import { STATION_TYPE_META, isOsceStationType } from "@/features/osce/components/station-type-meta";
import {
  OSCE_SPECIALTY_ACCENT,
  OSCE_SPECIALTY_OPTIONS,
  osceScenariosBySpecialty,
} from "@/features/osce/study-specialties";
import { OSCE_DIFFICULTIES, type OsceStationType } from "@/features/osce/schema";
import { matchesStudySpecialty } from "@/lib/study-specialties";
import { OsceTourButton, useOsceTourPage } from "@/features/osce/tour/osce-tour";

export const Route = createFileRoute("/osce/library/$stationType")({
  beforeLoad: ({ params }) => {
    if (!isOsceStationType(params.stationType)) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "OSCE scenarios | Jua" },
      { name: "description", content: "Choose an OSCE scenario by specialty and difficulty." },
    ],
  }),
  component: ScenarioLibrary,
});

function ScenarioLibrary() {
  const { stationType } = Route.useParams();
  const type = stationType as OsceStationType;
  const meta = STATION_TYPE_META[type];
  const Icon = meta.icon;
  const { specialty, difficulty } = Route.useSearch();
  const navigate = Route.useNavigate();
  const specialtyScenarios = osceScenariosBySpecialty(specialty);
  const scopedScenarios = specialtyScenarios.filter((station) => station.type === type);
  const voiceSupported = scopedScenarios.some((station) =>
    supportedFormats(station).includes("voice"),
  );
  const durations = scopedScenarios.map((station) =>
    Math.round(stationTiming(station).totalSeconds / 60),
  );
  const minMinutes = Math.min(...durations);
  const maxMinutes = Math.max(...durations);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const setSpecialty = (value?: string) =>
    void navigate({
      search: { specialty: value, difficulty: undefined },
      resetScroll: false,
    });

  useOsceTourPage({ page: "library", stationType: type });

  return (
    <main className="mx-auto max-w-6xl space-y-4 pb-8">
      <OsceAppBar
        back={
          <Link to="/osce" aria-label="Back to OSCE" className="compact-icon-button">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
        }
        title={meta.label}
        end={<OsceTourButton variant="icon" />}
      />
      {/* Phones and tablets: the intro without the hero card. */}
      <section className="lg:hidden" aria-label={`About ${meta.label}`}>
        <p className="text-sm font-semibold leading-relaxed text-foreground/75">
          {meta.description}
        </p>
        {durations.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-black">
            <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1.5 shadow-sm">
              <Clock3 className="size-3.5" aria-hidden="true" />
              {` ${minMinutes === maxMinutes ? minMinutes : `${minMinutes}–${maxMinutes}`} min`}
            </span>
            <span className="rounded-full bg-card px-3 py-1.5 shadow-sm">3 viva questions</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1.5 shadow-sm">
              <Sparkles className="size-3.5" aria-hidden="true" /> Guided &amp; Free-form
            </span>
            {voiceSupported && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1.5 shadow-sm">
                <Mic className="size-3.5" aria-hidden="true" /> Voice
              </span>
            )}
          </div>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2 max-lg:hidden">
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
        <div className="flex items-center gap-4">
          <Link
            to="/cases"
            search={{ specialty, level: undefined }}
            className="group inline-flex min-h-10 items-center gap-1.5 rounded text-xs font-extrabold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Browse cases
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <OsceTourButton />
        </div>
      </div>

      <section
        className={`clay-card relative overflow-hidden bg-gradient-to-br p-6 md:p-8 max-lg:hidden ${meta.hero}`}
        aria-labelledby="library-title"
      >
        <div className="relative z-10 max-w-2xl">
          <h1 id="library-title" className="text-3xl font-black">
            {specialty ? `${meta.label} · ${specialty}` : meta.label}
          </h1>
          <p className="mt-2 text-sm font-semibold text-foreground/75">{meta.description}</p>
          {durations.length > 0 && (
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
          )}
        </div>
        <span
          className={`absolute -right-6 -top-6 hidden size-44 place-items-center rounded-full opacity-70 sm:grid ${meta.tile}`}
          aria-hidden="true"
        >
          <Icon className="size-20" />
        </span>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <OsceScenarioResults
          title="Choose a scenario"
          specialty={specialty}
          tabs={
            <div data-osce-tour="osce-specialties">
              <SpecialtyTabs
                options={OSCE_SPECIALTY_OPTIONS}
                value={specialty}
                onChange={setSpecialty}
                accent={OSCE_SPECIALTY_ACCENT}
              />
            </div>
          }
          filters={<OsceStationTypeFilter scenarios={specialtyScenarios} current={type} />}
          compactFilters={
            <div className="mt-1 flex items-center gap-2">
              <label data-osce-tour="osce-specialties" className="relative min-w-0 flex-1">
                <span className="sr-only">Filter by specialty</span>
                <select
                  value={
                    specialty
                      ? (OSCE_SPECIALTY_OPTIONS.find((option) =>
                          matchesStudySpecialty([option.label], specialty),
                        )?.label ?? specialty)
                      : ""
                  }
                  onChange={(event) => setSpecialty(event.target.value || undefined)}
                  className="clay-button h-12 w-full appearance-none truncate rounded-full border-0 bg-card pl-4 pr-10 text-sm font-black"
                >
                  <option value="">All specialties</option>
                  {OSCE_SPECIALTY_OPTIONS.map((option) => (
                    <option key={option.label} value={option.label}>
                      {option.label}
                    </option>
                  ))}
                  {specialty &&
                    !OSCE_SPECIALTY_OPTIONS.some((option) =>
                      matchesStudySpecialty([option.label], specialty),
                    ) && <option value={specialty}>{specialty}</option>}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2"
                  aria-hidden="true"
                />
              </label>
              <button
                type="button"
                data-osce-tour="library-filters"
                onClick={() => setFiltersOpen(true)}
                aria-label={
                  difficulty
                    ? `Filters: ${DIFFICULTY_LABEL[difficulty]} difficulty`
                    : "Station type and difficulty filters"
                }
                aria-haspopup="dialog"
                className="compact-icon-button relative size-12"
              >
                <SlidersHorizontal className="size-5" aria-hidden="true" />
                {difficulty && (
                  <span
                    className="absolute right-2.5 top-2.5 size-2 rounded-full bg-pink"
                    aria-hidden="true"
                  />
                )}
              </button>
              <BottomSheet
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                title="Filters"
                icon={
                  <span className="grid size-9 place-items-center rounded-2xl bg-pink-soft text-rose-800">
                    <SlidersHorizontal className="size-[1.1rem]" aria-hidden="true" />
                  </span>
                }
              >
                <h3 className="mt-5 text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">
                  Difficulty
                </h3>
                <div
                  className="osce-segmented is-4 mt-2"
                  role="group"
                  aria-label="Filter by difficulty"
                >
                  {[undefined, ...OSCE_DIFFICULTIES].map((value) => (
                    <button
                      key={value ?? "all"}
                      type="button"
                      aria-pressed={difficulty === value}
                      onClick={() =>
                        void navigate({
                          search: { specialty, difficulty: value },
                          resetScroll: false,
                        })
                      }
                    >
                      {value ? DIFFICULTY_LABEL[value] : "Any"}
                    </button>
                  ))}
                </div>
                <h3 className="mt-5 text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">
                  Station type
                </h3>
                <div className="mt-2" onClickCapture={() => setFiltersOpen(false)}>
                  <OsceStationTypeList scenarios={specialtyScenarios} current={type} />
                </div>
              </BottomSheet>
            </div>
          }
          compactEnd={
            <Link
              to="/cases"
              search={{ specialty, level: undefined }}
              className="inline-flex min-h-10 items-center gap-1 text-xs font-extrabold text-muted-foreground"
            >
              Browse cases <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          }
          scenarios={scopedScenarios}
          difficulty={difficulty}
          onDifficultyChange={(value) =>
            void navigate({ search: { specialty, difficulty: value }, resetScroll: false })
          }
        />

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
