// Screen 7: rubric-based examiner debrief shared by all five station types.
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CloudOff,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { DrAmbrose, type AmbroseExpression } from "@/features/case-challenge/components/dr-ambrose";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import {
  FORMAT_LABELS,
  PRACTICE_BAND_LABELS,
  type EvaluationCriterion,
  type EvaluationItem,
  type StationEvaluation,
} from "../evaluation.js";
import type { OsceStationType } from "../schema.js";
import { OsceTourButton, useOsceTourPage } from "../tour/osce-tour.js";
import { OsceAppBar } from "./compact-chrome.js";
import { MODE_COPY, STATION_TYPE_META } from "./station-type-meta.js";

export type AttemptSaveState = "saving" | "saved" | "local_only" | "awaiting_marking";

const BAND_COPY: Record<
  StationEvaluation["practiceBand"],
  { expression: AmbroseExpression; line: string; tone: string }
> = {
  strong: {
    expression: "proud",
    line: "A purposeful, well-structured station. Review the few misses, then try it under Exam conditions.",
    tone: "from-mint-soft via-card to-blue-soft",
  },
  developing: {
    expression: "encouraging",
    line: "Solid foundations. The marksheet shows where a little more structure will earn the remaining marks.",
    tone: "from-blue-soft via-card to-lavender-soft",
  },
  further_practice: {
    expression: "concerned",
    line: "Use this as a rehearsal, not a verdict. Start with the safety points and key omissions below.",
    tone: "from-pink-soft via-card to-lavender-soft",
  },
};

function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function StationDebrief({
  evaluation,
  stationType,
  saveState,
  aiPending = false,
  aiFailed = false,
  onRetryAi,
  narrative,
  domainComments,
  onRetry,
  children,
}: {
  evaluation: StationEvaluation;
  stationType: OsceStationType;
  saveState: AttemptSaveState;
  aiPending?: boolean;
  aiFailed?: boolean;
  onRetryAi?: () => void;
  narrative?: string | null;
  domainComments?: Record<string, string>;
  onRetry: () => void;
  children?: ReactNode;
}) {
  const meta = STATION_TYPE_META[stationType];
  const band = BAND_COPY[evaluation.practiceBand];
  const headline = evaluation.rating?.label ?? PRACTICE_BAND_LABELS[evaluation.practiceBand];
  const taskCriteria = evaluation.criteria.filter((criterion) => criterion.kind !== "deduction");
  const deductions = evaluation.criteria.filter((criterion) => criterion.kind === "deduction");
  useOsceTourPage({
    page: "debrief",
    stationType,
    format: evaluation.format,
    mode: evaluation.mode,
  });
  const compact = useCompactLayout();

  return (
    <main className="osce-shell osce-debrief mx-auto max-w-7xl space-y-5 pb-8">
      {compact ? (
        <OsceAppBar
          back={
            <Link
              to="/osce/library/$stationType"
              params={{ stationType }}
              aria-label={`Back to ${meta.label}`}
              className="compact-icon-button"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
          }
          title="Debrief"
          end={<OsceTourButton variant="icon" />}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              params={{ stationType }}
              className="hover:text-foreground"
            >
              {meta.label}
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span>{evaluation.title}</span>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span className="text-foreground">Debrief</span>
          </nav>
          <OsceTourButton />
        </div>
      )}

      <section
        data-osce-tour="debrief-score"
        className={`clay-card grid items-center gap-5 overflow-hidden bg-gradient-to-br p-6 md:grid-cols-[minmax(0,1fr)_auto_11rem] md:p-8 ${band.tone}`}
        aria-labelledby="debrief-title"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink">
            Station complete · {MODE_COPY[evaluation.mode].label} ·{" "}
            {FORMAT_LABELS[evaluation.format]}
          </p>
          <h1 id="debrief-title" className="mt-2 text-3xl font-black md:text-4xl">
            {headline}
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-foreground/80">
            {evaluation.title}. {band.line}
          </p>
          {narrative && (
            <p className="mt-3 max-w-2xl rounded-2xl bg-card/75 p-3 text-sm font-semibold leading-relaxed">
              <span className="font-black">Examiner's summary: </span>
              {narrative}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-black">
            <span className="rounded-full bg-card/80 px-3 py-1.5">
              {formatMarks(evaluation.marksAvailable)} marks available
            </span>
            <span className="rounded-full bg-card/80 px-3 py-1.5">
              Viva answered: {evaluation.viva.answered}/{evaluation.viva.total}
            </span>
            {evaluation.assisted && (
              <span className="rounded-full bg-lavender-soft px-3 py-1.5 text-violet-800">
                Assisted attempt
                {evaluation.formatsUsed.includes("guided") ? " (guided prompts)" : " (hints used)"}
              </span>
            )}
            {evaluation.uncertainCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-yellow-soft px-3 py-1.5 text-amber-900">
                <CircleHelp className="size-3.5" aria-hidden="true" /> {evaluation.uncertainCount}{" "}
                to double-check
              </span>
            )}
            <SaveChip state={saveState} />
          </div>
        </div>
        <ScoreRing
          awarded={evaluation.marksAwarded}
          available={evaluation.marksAvailable}
          percent={evaluation.percent}
        />
        <DrAmbrose expression={band.expression} className="mx-auto hidden w-40 md:block" />
      </section>

      {aiPending && (
        <div className="clay-card flex items-center gap-3 bg-lavender-soft p-4" role="status">
          <LoaderCircle className="size-5 animate-spin text-lavender" aria-hidden="true" />
          <p className="text-sm font-black">Marking your written answers against the rubric…</p>
        </div>
      )}
      {aiFailed && (
        <div
          className="clay-card flex flex-wrap items-center justify-between gap-3 bg-yellow-soft p-4"
          role="alert"
        >
          <p className="text-sm font-black">Your written answers couldn't be marked right now.</p>
          {onRetryAi && (
            <button
              type="button"
              onClick={onRetryAi}
              className="clay-button inline-flex items-center gap-2 bg-card px-4 py-2 text-xs font-black"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Try again
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          data-osce-tour="debrief-marksheet"
          className="clay-card h-fit bg-card p-5 md:p-6"
          aria-labelledby="marksheet-title"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-mint">
                Examiner marksheet
              </p>
              <h2 id="marksheet-title" className="mt-1 text-xl font-black">
                Marks by rubric criterion
              </h2>
            </div>
            <span className="rounded-full bg-pink-soft px-3 py-1 text-[10px] font-black uppercase tracking-wider text-rose-800">
              Rubric · station-specific
            </span>
          </div>
          <ul className="mt-5 space-y-2">
            {taskCriteria.map((criterion) => (
              <CriterionRow
                key={criterion.id}
                criterion={criterion}
                comment={domainComments?.[criterion.id]}
              />
            ))}
          </ul>
          {deductions.map((criterion) => (
            <p
              key={criterion.id}
              className="mt-3 rounded-2xl bg-muted px-4 py-2 text-xs font-bold text-muted-foreground"
            >
              {criterion.label}: {formatMarks(criterion.marksAwarded)} marks
            </p>
          ))}
        </section>

        <aside className="space-y-4">
          <section
            data-osce-tour="debrief-feedback"
            className="clay-card bg-card p-5"
            aria-labelledby="debrief-feedback-title"
          >
            <h2 id="debrief-feedback-title" className="text-sm font-black">
              Debrief
            </h2>
            <FeedbackList
              title="Strengths"
              tone="bg-mint-soft"
              icon={<Check className="size-4 text-emerald-700" aria-hidden="true" />}
              items={evaluation.strengths}
              empty="Strengths will show here as you secure rubric points."
            />
            <FeedbackList
              title="Missed important elements"
              tone="bg-yellow-soft"
              icon={<Target className="size-4 text-amber-700" aria-hidden="true" />}
              items={evaluation.missed}
              empty="Nothing important was missed."
            />
            <FeedbackList
              title="Clinical reasoning"
              tone="bg-lavender-soft"
              icon={<Sparkles className="size-4 text-violet-700" aria-hidden="true" />}
              items={evaluation.reasoning}
              empty="All viva questions were fully answered."
            />
            <FeedbackList
              title="Try next time"
              tone="bg-blue-soft"
              icon={<ArrowRight className="size-4 text-sky-700" aria-hidden="true" />}
              items={evaluation.suggestions}
              empty="Keep the same structure under Exam conditions."
            />
          </section>

          <SafetyPanel evaluation={evaluation} />

          <div data-osce-tour="debrief-actions" className="clay-card space-y-2 bg-card p-4">
            <button
              type="button"
              onClick={onRetry}
              className="clay-button flex w-full items-center justify-center gap-2 bg-pink px-5 py-3 text-sm font-black text-primary-foreground"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Retry station
            </button>
            <Link
              to="/osce/library/$stationType"
              params={{ stationType }}
              className="clay-button flex w-full items-center justify-center gap-2 bg-yellow-soft px-5 py-3 text-sm font-black"
            >
              Explore more scenarios
            </Link>
            <Link
              to="/osce"
              className="clay-button flex w-full items-center justify-center gap-2 bg-lavender-soft px-5 py-3 text-sm font-black text-violet-800"
            >
              Return to stations
            </Link>
          </div>
        </aside>
      </div>

      {children}

      <p className="text-center text-xs font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </main>
  );
}

function SaveChip({ state }: { state: AttemptSaveState }) {
  if (state === "awaiting_marking") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-card/80 px-3 py-1.5 text-muted-foreground">
        <CloudOff className="size-3.5" aria-hidden="true" /> Saved once marking finishes
      </span>
    );
  }
  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-card/80 px-3 py-1.5 text-muted-foreground">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> Saving
      </span>
    );
  }
  if (state === "local_only") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-card/80 px-3 py-1.5 text-muted-foreground">
        <CloudOff className="size-3.5" aria-hidden="true" /> Saved on this device
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-3 py-1.5 text-emerald-800">
      <Check className="size-3.5" aria-hidden="true" /> Saved to your progress
    </span>
  );
}

function ScoreRing({
  awarded,
  available,
  percent,
}: {
  awarded: number;
  available: number;
  percent: number;
}) {
  return (
    <div
      className="mx-auto grid size-36 place-items-center rounded-full p-2 shadow-inner"
      style={{
        background: `conic-gradient(var(--pink) ${percent * 3.6}deg, color-mix(in oklab, var(--muted) 85%, white) 0deg)`,
      }}
      role="img"
      aria-label={`${formatMarks(awarded)} out of ${formatMarks(available)} marks, ${percent} percent`}
    >
      <div className="grid size-full place-items-center rounded-full bg-card text-center">
        <div>
          <p className="font-mono text-3xl font-black leading-none">
            {formatMarks(awarded)}
            <span className="text-base text-muted-foreground">/{formatMarks(available)}</span>
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
            {percent}% · marks
          </p>
        </div>
      </div>
    </div>
  );
}

function CriterionRow({
  criterion,
  comment,
}: {
  criterion: EvaluationCriterion;
  comment?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const ratio = criterion.marksAvailable ? criterion.marksAwarded / criterion.marksAvailable : 0;
  const empty = criterion.marksAwarded === 0;
  return (
    <li className="rounded-[20px] bg-muted/55">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 rounded-[20px] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black">{criterion.label}</span>
          <span className="mt-0.5 block text-[11px] font-bold text-muted-foreground">
            {empty
              ? "No matching evidence captured"
              : `${criterion.items.filter((item) => item.status === "awarded").length} of ${criterion.items.length} points secured`}
          </span>
        </span>
        <span
          className="hidden h-2 w-28 overflow-hidden rounded-full bg-card sm:block"
          aria-hidden="true"
        >
          <span
            className="block h-full rounded-full bg-mint transition-[width]"
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
        <span className="w-14 text-right font-mono text-sm font-black">
          {formatMarks(criterion.marksAwarded)}/{formatMarks(criterion.marksAvailable)}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="space-y-2 px-3.5 pb-3.5">
          {comment && (
            <p className="rounded-2xl bg-card/80 p-3 text-xs font-semibold leading-relaxed text-muted-foreground">
              {comment}
            </p>
          )}
          <ul className="space-y-2">
            {criterion.items.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

function ItemRow({ item }: { item: EvaluationItem }) {
  const icon =
    item.status === "awarded" ? (
      <Check className="size-3" />
    ) : item.status === "partial" ? (
      <CircleHelp className="size-3" />
    ) : item.status === "penalised" ? (
      <AlertTriangle className="size-3" />
    ) : (
      <XCircle className="size-3" />
    );
  const tone =
    item.status === "awarded"
      ? "bg-mint text-white"
      : item.status === "partial"
        ? "bg-yellow text-foreground"
        : item.status === "penalised"
          ? "bg-peach text-foreground"
          : "bg-pink-soft text-rose-800";
  return (
    <li className="flex items-start gap-2 rounded-2xl bg-card p-3 text-xs shadow-sm">
      <span
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${tone}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-bold leading-relaxed">{item.label}</span>
          <span className="font-mono text-[11px] font-black text-muted-foreground">
            {formatMarks(item.marksAwarded)}/{formatMarks(item.marksAvailable)}
          </span>
        </span>
        {item.evidence && (
          <span className="mt-1 block rounded-xl bg-muted/70 px-2.5 py-1.5 text-[11px] font-semibold italic text-foreground/80">
            {item.source === "guided" ? "Your choice: " : "Your words: "}“{item.evidence}”
          </span>
        )}
        {item.feedback && item.status !== "awarded" && (
          <span className="mt-1 block text-[11px] font-semibold leading-relaxed text-muted-foreground">
            {item.feedback}
          </span>
        )}
        <span className="mt-1 flex flex-wrap gap-1.5">
          {item.safetyCritical && (
            <span className="rounded-full bg-pink-soft px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-rose-800">
              Safety-critical
            </span>
          )}
          {item.uncertain && (
            <span className="rounded-full bg-yellow-soft px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-900">
              Low confidence — check
            </span>
          )}
        </span>
      </span>
    </li>
  );
}

function FeedbackList({
  title,
  tone,
  icon,
  items,
  empty,
}: {
  title: string;
  tone: string;
  icon: ReactNode;
  items: string[];
  empty: string;
}) {
  return (
    <div className={`mt-3 rounded-2xl p-3 ${tone}`}>
      <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider">
        {icon} {title}
      </p>
      {items.length ? (
        <ul className="mt-2 space-y-1.5">
          {items.map((item) => (
            <li key={item} className="text-xs font-semibold leading-relaxed">
              • {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs font-semibold text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function SafetyPanel({ evaluation }: { evaluation: StationEvaluation }) {
  if (!evaluation.safetyFlags.length) {
    return (
      <section className="clay-card flex gap-3 bg-mint-soft p-4">
        <ShieldCheck className="size-5 shrink-0 text-emerald-700" aria-hidden="true" />
        <p className="text-xs font-bold leading-relaxed">
          No safety concerns were flagged. Safety is reported separately from your marks.
        </p>
      </section>
    );
  }
  return (
    <section className="clay-card bg-pink-soft p-4" aria-labelledby="safety-title">
      <h2 id="safety-title" className="flex items-center gap-2 text-sm font-black text-rose-900">
        <AlertTriangle className="size-4" aria-hidden="true" /> Safety concerns
      </h2>
      <ul className="mt-2 space-y-2">
        {evaluation.safetyFlags.map((flag) => (
          <li
            key={flag.id}
            className="rounded-2xl bg-card/80 p-2.5 text-xs font-bold leading-relaxed"
          >
            <span className="block">
              {flag.kind === "critical_omission"
                ? "Omitted: "
                : flag.kind === "review"
                  ? "Review: "
                  : ""}
              {flag.label}
            </span>
            {flag.detail && (
              <span className="mt-1 block font-semibold italic text-muted-foreground">
                “{flag.detail}”
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] font-semibold text-rose-900/80">
        Safety concerns are recorded separately from the numerical score.
      </p>
    </section>
  );
}
