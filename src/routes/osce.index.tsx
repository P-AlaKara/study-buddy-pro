import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  Bell,
  ChevronRight,
  ClipboardCheck,
  DoorOpen,
  MessageSquareQuote,
} from "lucide-react";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { scenariosOfType } from "@/features/osce/catalog";
import {
  STATION_TYPE_META,
  STATION_TYPE_ORDER,
} from "@/features/osce/components/station-type-meta";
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
  useOsceTourPage({ page: "hub" });
  return (
    <main className="osce-hub mx-auto max-w-6xl space-y-8 pb-8">
      <OsceOverview />
      <OsceSequence />
      <p className="text-center text-xs font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </main>
  );
}

function OsceOverview() {
  const local = useLocalOsceProgress();
  const summaries = useOsceAttemptSummaries();
  const attempted = new Set([
    ...Object.keys(local.stations),
    ...(summaries.data ?? []).map((summary) => summary.stationId),
  ]);

  return (
    <>
      <section
        className="clay-card relative overflow-hidden bg-gradient-to-br from-pink-soft via-lavender-soft to-blue-soft p-6 md:p-8"
        aria-labelledby="osce-title"
      >
        {/* Right padding keeps the copy clear of Dr. Ambrose where he's shown. */}
        <div className="relative z-10 lg:pr-52">
          <h1 id="osce-title" className="max-w-3xl text-3xl font-black leading-tight md:text-4xl">
            Practise OSCE stations, from history taking to handover.
          </h1>
          {/* Phones and tablets: the intro sits beside Dr. Ambrose, then one
              full-width call to action. */}
          <div className="mt-2 flex items-end gap-3 lg:hidden">
            <p className="flex-1 pb-3 text-sm font-semibold leading-relaxed text-foreground/75">
              Five station types, each with a door note, a timed task, an examiner viva and a
              rubric-based marksheet.
            </p>
            <div
              className="pointer-events-none -mb-1 w-24 shrink-0 min-[400px]:w-28 sm:w-32"
              aria-hidden="true"
            >
              <DrAmbrose expression="encouraging" />
            </div>
          </div>
          <a
            href="#station-types"
            className="clay-button mt-3 flex min-h-12 items-center justify-center gap-2 bg-foreground px-5 text-sm font-black text-background lg:hidden"
          >
            Explore stations <ArrowRight className="size-4" aria-hidden="true" />
          </a>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 lg:hidden">
            <OsceTourButton className="min-h-11 bg-card/80 px-4" />
            <BrowseCasesLink />
          </div>
          <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-foreground/75 max-lg:hidden">
            Five station types, each with a door note, a timed task, an examiner viva and a
            rubric-based marksheet.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 max-lg:hidden">
            <a
              href="#station-types"
              className="clay-button inline-flex items-center gap-2 bg-foreground px-5 py-3 text-sm font-black text-background"
            >
              Explore stations <ArrowDown className="size-4" aria-hidden="true" />
            </a>
            <OsceTourButton variant="hero" />
            <BrowseCasesLink />
          </div>
        </div>
        <div
          className="pointer-events-none absolute -bottom-4 right-3 hidden w-36 md:w-44 lg:block"
          aria-hidden="true"
        >
          <DrAmbrose expression="encouraging" />
        </div>
      </section>

      <section id="station-types" aria-labelledby="station-types-title" className="scroll-mt-24">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">
          Station types
        </p>
        <h2 id="station-types-title" className="mt-1 text-2xl font-black">
          Choose what to practise
        </h2>
        {/* Phones and tablets: one tappable row per station type. */}
        <ul data-osce-tour="hub-types" className="clay-card mt-3 space-y-1.5 bg-card p-2 lg:hidden">
          {STATION_TYPE_ORDER.map((type) => {
            const meta = STATION_TYPE_META[type];
            const Icon = meta.icon;
            const scenarios = scenariosOfType(type);
            const done = scenarios.filter((station) => attempted.has(station.id)).length;
            return (
              <li key={type}>
                <Link
                  to="/osce/library/$stationType"
                  params={{ stationType: type }}
                  className="flex min-h-16 items-center gap-3 rounded-[18px] bg-background/70 p-2.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink active:scale-[0.99]"
                >
                  <span
                    className={`grid size-12 shrink-0 place-items-center rounded-2xl ${meta.tile}`}
                    aria-hidden="true"
                  >
                    <Icon className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black leading-snug">{meta.label}</span>
                    <span className="mt-0.5 block truncate text-xs font-semibold text-muted-foreground">
                      {meta.description}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                        {`${scenarios.length} scenarios · Viva included`}
                      </span>
                      <span
                        className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-muted"
                        aria-label={`${done} of ${scenarios.length} attempted`}
                      >
                        <span
                          className="progress-gradient block h-full rounded-full"
                          style={{ width: `${(done / Math.max(1, scenarios.length)) * 100}%` }}
                        />
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    className="size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
        <div
          data-osce-tour="hub-types"
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 max-lg:hidden"
        >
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

function BrowseCasesLink() {
  const { specialty } = Route.useSearch();
  return (
    <Link
      to="/cases"
      search={{ specialty, level: undefined }}
      className="group inline-flex min-h-11 items-center gap-1.5 rounded px-1 text-sm font-extrabold text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Browse cases
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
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
        Each station follows the OSCE sequence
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
