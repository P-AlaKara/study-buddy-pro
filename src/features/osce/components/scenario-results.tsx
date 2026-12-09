import { useId, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronRight, Clock3 } from "lucide-react";
import { studySpecialtyLabel } from "@/lib/study-specialties";
import { stationTiming, type AnyOsceStation } from "../catalog";
import { FORMAT_LABELS } from "../evaluation";
import { bestStationResult } from "../progress";
import { OSCE_DIFFICULTIES, type OsceDifficulty, type OsceMode } from "../schema";
import { useLocalOsceProgress, useOsceAttemptSummaries } from "../use-osce-data";
import { MODE_COPY, STATION_TYPE_META } from "./station-type-meta";

export const DIFFICULTY_LABEL: Record<OsceDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function OsceScenarioResults({
  id,
  eyebrow,
  title,
  specialty,
  tabs,
  filters,
  scenarios,
  difficulty,
  onDifficultyChange,
  showStationType = false,
  compactFilters,
  compactEnd,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  /** The selected specialty, named in the results count. */
  specialty?: string | undefined;
  /** Specialty navigation, shown between the heading and the results row. */
  tabs?: ReactNode;
  /** Extra filters shown before the difficulty filter. */
  filters?: ReactNode;
  scenarios: readonly AnyOsceStation[];
  difficulty: OsceDifficulty | undefined;
  onDifficultyChange: (difficulty?: OsceDifficulty) => void;
  showStationType?: boolean;
  /**
   * Phones and tablets (below `lg`): replaces `tabs` and the filter row, e.g.
   * a specialty picker and a filters button that opens a sheet.
   */
  compactFilters?: ReactNode;
  /** Below `lg`: shown at the end of the results count row. */
  compactEnd?: ReactNode;
}) {
  const titleId = useId();
  const local = useLocalOsceProgress();
  const summaries = useOsceAttemptSummaries();
  const visible = difficulty
    ? scenarios.filter((station) => station.scenario.difficulty === difficulty)
    : scenarios;

  return (
    <section id={id} aria-labelledby={titleId} className="scroll-mt-24">
      {eyebrow && (
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">{eyebrow}</p>
      )}
      <h2
        id={titleId}
        className={`font-black ${eyebrow ? "mt-1 text-2xl" : "text-xl"}${compactFilters ? " max-lg:sr-only" : ""}`}
      >
        {title}
      </h2>
      {tabs && <div className={compactFilters ? "mt-3 max-lg:hidden" : "mt-3"}>{tabs}</div>}
      {compactFilters && <div className="lg:hidden">{compactFilters}</div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-muted-foreground" role="status">
          {visible.length} {specialty ? `${specialty} ` : ""}
          {visible.length === 1 ? "scenario" : "scenarios"}
        </p>
        {compactEnd && <div className="lg:hidden">{compactEnd}</div>}
        <div
          className={
            compactFilters
              ? "flex flex-wrap items-center gap-2 max-lg:hidden"
              : "flex flex-wrap items-center gap-2"
          }
        >
          {filters}
          {(scenarios.length > 0 || difficulty) && (
            <div
              data-osce-tour="library-filters"
              className="flex flex-wrap gap-1 rounded-2xl bg-muted p-1"
              role="group"
              aria-label="Filter by difficulty"
            >
              {[undefined, ...OSCE_DIFFICULTIES].map((value) => (
                <button
                  key={value ?? "all"}
                  type="button"
                  aria-pressed={difficulty === value}
                  onClick={() => onDifficultyChange(value)}
                  className={`min-h-9 rounded-xl px-3 py-1.5 text-xs font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${difficulty === value ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {value ? (
                    DIFFICULTY_LABEL[value]
                  ) : (
                    <>
                      Any<span className="max-sm:sr-only"> difficulty</span>
                    </>
                  )}
                </button>
              ))}
            </div>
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
          const bestPercent = Math.max(best?.result.bestPercent ?? -1, server?.bestPercent ?? -1);
          const [bestMode, bestFormat] =
            best && best.result.bestPercent >= (server?.bestPercent ?? -1)
              ? best.key.split(":")
              : [server?.bestMode, server?.bestFormat];
          const minutes = Math.round(stationTiming(station).totalSeconds / 60);
          const meta = STATION_TYPE_META[station.type];
          const TypeIcon = meta.icon;
          return (
            <li key={station.id} data-osce-tour={position === 0 ? "library-card" : undefined}>
              {/* Phones and tablets: a compact, fully tappable row. */}
              <Link
                to="/osce/$stationId"
                params={{ stationId: station.id }}
                className="clay-card flex items-center gap-3 bg-card p-3.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink active:scale-[0.99] lg:hidden"
              >
                <span
                  className={`grid size-12 shrink-0 place-items-center self-start rounded-2xl ${meta.tile}`}
                  aria-hidden="true"
                >
                  <TypeIcon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-black leading-snug">{station.title}</span>
                  <span className="mt-0.5 block text-xs font-bold text-muted-foreground">
                    {`${studySpecialtyLabel(station.scenario.specialty)} · ${DIFFICULTY_LABEL[station.scenario.difficulty]}`}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-black">
                    {showStationType && (
                      <span className="rounded-full bg-pink-soft px-2.5 py-1">{meta.label}</span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
                      <Clock3 className="size-3" aria-hidden="true" />
                      {` ${minutes} min`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-emerald-800">
                      <Check className="size-3" aria-hidden="true" /> Viva included
                    </span>
                  </span>
                  {attempts > 0 && (
                    <span className="mt-1.5 block text-[11px] font-black text-muted-foreground">
                      {`Best ${bestPercent}%${bestMode ? ` · ${MODE_COPY[bestMode as OsceMode]?.label ?? ""}` : ""}${bestFormat && bestFormat !== "legacy" ? ` · ${FORMAT_LABELS[bestFormat as keyof typeof FORMAT_LABELS] ?? ""}` : ""} · ${attempts} attempt${attempts === 1 ? "" : "s"}`}
                    </span>
                  )}
                </span>
                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/osce/$stationId"
                params={{ stationId: station.id }}
                className="clay-card group grid gap-3 bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-5 max-lg:hidden"
              >
                <div className="min-w-0">
                  <h3 className="text-base font-black">{station.title}</h3>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-muted-foreground">
                    {station.scenario.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-black">
                    {showStationType && (
                      <span className="rounded-full bg-pink-soft px-2.5 py-1">
                        {STATION_TYPE_META[station.type].label}
                      </span>
                    )}
                    <span className="rounded-full bg-blue-soft px-2.5 py-1">
                      {studySpecialtyLabel(station.scenario.specialty)}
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
                        <Check className="mt-0.5 size-3 shrink-0 text-mint" aria-hidden="true" />{" "}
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
        <div className="mt-4 rounded-2xl bg-muted p-5 text-center text-sm font-bold text-muted-foreground">
          <p>
            {scenarios.length
              ? "No scenarios match this difficulty."
              : "No scenarios are available for this specialty here."}
          </p>
          {difficulty && scenarios.length > 0 && (
            <button
              type="button"
              onClick={() => onDifficultyChange()}
              className="mt-2 rounded text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Clear difficulty
            </button>
          )}
        </div>
      )}
    </section>
  );
}
