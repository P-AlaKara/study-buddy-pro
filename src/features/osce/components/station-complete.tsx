import { useState } from "react";
import { AlertTriangle, Check, Clock3, Share2 } from "lucide-react";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { createOsceDebrief, type TimelineReview } from "../debrief.js";
import { formatOsceClock, type OsceState } from "../engine.js";
import { evaluateConversationAttempt, FORMAT_LABELS } from "../evaluation.js";
import type { OsceAiNarrative } from "../osce-ai.functions.js";
import type { OsceMode, OsceStation } from "../schema.js";

const MODE_LABELS: Record<OsceMode, string> = {
  learn: "Learn",
  practice: "Practice",
  exam: "Exam",
};

/**
 * Conversation-station review shown beneath the rubric marksheet: how the
 * consultation unfolded, cues, rapport, an expert model run and the examiner's
 * reactions and answers.
 */
export function ConversationReview({
  game,
  station,
  aiNarrative = null,
}: {
  game: OsceState;
  station: OsceStation;
  aiNarrative?: OsceAiNarrative | null;
}) {
  const [shareStatus, setShareStatus] = useState<"idle" | "shared" | "copied" | "downloaded">(
    "idle",
  );
  const result = game.finalResult;
  if (!result) return null;
  const debrief = createOsceDebrief(game, station, aiNarrative);
  const hasVoice = game.interactions.some((interaction) => interaction.source === "voice");

  async function shareResult() {
    const marks = evaluateConversationAttempt(game, station);
    const text = [
      `Medley OSCE — ${station.title}`,
      `${MODE_LABELS[game.mode]} · ${FORMAT_LABELS[marks.format]}: ${marks.marksAwarded}/${marks.marksAvailable} marks (${marks.percent}%)`,
      "Educational practice only.",
    ].join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: "My Medley OSCE result", text });
        setShareStatus("shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setShareStatus("copied");
        return;
      } catch {
        // Fall through to a local text download when clipboard access is unavailable.
      }
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `medley-osce-${station.id}-${game.mode}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    setShareStatus("downloaded");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-mint">
            Consultation review
          </p>
          <h2 className="mt-1 text-2xl font-black">How your consultation unfolded</h2>
        </div>
        <button
          type="button"
          onClick={shareResult}
          aria-live="polite"
          className="clay-button inline-flex items-center gap-2 bg-lavender-soft px-4 py-2.5 text-xs font-black text-lavender"
        >
          <Share2 className="size-4" aria-hidden="true" />
          {shareStatus === "idle"
            ? "Share result card"
            : shareStatus === "copied"
              ? "Result copied"
              : shareStatus === "downloaded"
                ? "Result downloaded"
                : "Result shared"}
        </button>
      </div>

      <section
        className="clay-card overflow-hidden bg-card p-5 md:p-6"
        aria-labelledby="timeline-title"
      >
        <SectionHeading
          eyebrow="Consultation replay"
          title="Timeline"
          id="timeline-title"
          aside={`${formatOsceClock(station.clockSeconds - game.remainingSeconds)} used${result.score.wastedSeconds ? ` · ${result.score.wastedSeconds}s on poor technique` : ""}`}
        />
        <DebriefTimeline timeline={debrief.timeline} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
        <div className="space-y-5">
          <section className="clay-card bg-blue-soft p-5 md:p-6" aria-labelledby="cue-report-title">
            <SectionHeading
              eyebrow="Cue report"
              title={`The patient dropped ${debrief.triggeredCueCount} cue${debrief.triggeredCueCount === 1 ? "" : "s"}. You picked up ${debrief.pickedCueCount}.`}
              id="cue-report-title"
            />
            <div className="mt-4 space-y-3">
              {debrief.cues.map((cue) => (
                <article key={cue.cue.id} className="rounded-2xl bg-card/85 p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-black">“{cue.cue.patientLine}”</p>
                    <CueStatus status={cue.status} />
                  </div>
                  <p className="mt-2 text-xs font-bold leading-relaxed text-muted-foreground">
                    A strong response: {cue.idealResponseLabel}
                  </p>
                  {cue.triggeredAtSecond !== null && (
                    <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                      Raised at {formatElapsed(cue.triggeredAtSecond)}
                      {cue.resolvedAtSecond !== null
                        ? ` · resolved at ${formatElapsed(cue.resolvedAtSecond)}`
                        : ""}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="clay-card bg-card p-5 md:p-6" aria-labelledby="rapport-title">
            <SectionHeading
              eyebrow="Patient relationship"
              title="Rapport over time"
              id="rapport-title"
              aside={`Finished at ${result.score.rapport}/100`}
            />
            <RapportGraph points={debrief.rapportHistory} clockSeconds={station.clockSeconds} />
          </section>
        </div>

        <div className="space-y-5">
          <section
            className="clay-card bg-lavender-soft p-5 md:p-6"
            aria-labelledby="model-run-title"
          >
            <SectionHeading eyebrow="Expert comparison" title="Model run" id="model-run-title" />
            <p className="mt-2 text-xs font-bold leading-relaxed text-muted-foreground">
              One efficient order — not the only safe approach.
              {hasVoice ? "" : " Your action number appears where you made the same move."}
            </p>
            <ol
              className="mt-4 max-h-[34rem] space-y-2 overflow-y-auto pr-1"
              tabIndex={0}
              aria-label="Scrollable model consultation order"
            >
              {debrief.modelRun.map((step, index) => (
                <li key={step.cardId} className="flex gap-3 rounded-2xl bg-card/80 p-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lavender text-xs font-black text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-black">{step.label}</p>
                    <p className="mt-1 text-[11px] font-semibold leading-relaxed text-muted-foreground">
                      {step.reason}
                    </p>
                    {!hasVoice && (
                      <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-lavender">
                        {step.chosenAtAction
                          ? `You did this at action ${step.chosenAtAction}`
                          : "Not covered"}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {game.examinerReactions.length > 0 && (
        <section className="clay-card bg-card p-5 md:p-6" aria-labelledby="ambrose-replay-title">
          <SectionHeading
            eyebrow="Examiner replay"
            title="What Dr. Ambrose was thinking"
            id="ambrose-replay-title"
            aside={`${game.examinerReactions.length} reactions`}
          />
          <p className="mt-2 max-w-3xl text-xs font-bold leading-relaxed text-muted-foreground">
            Like real examiners, Dr. Ambrose wasn't always readable — some reactions weren't about
            your action at all.
          </p>
          <div
            className="mt-5 overflow-x-auto pb-3"
            tabIndex={0}
            aria-label="Scrollable examiner reaction replay"
          >
            <ol className="flex min-w-max gap-3">
              {game.examinerReactions.map((reaction) => (
                <li key={reaction.id} className="w-48 shrink-0 rounded-[22px] bg-muted/60 p-3">
                  <div className="flex items-center gap-2">
                    <DrAmbrose
                      expression={reaction.expression}
                      accessory="clipboard"
                      variant="logo"
                      className="w-16 shrink-0"
                    />
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                        Action {reaction.actionNumber}
                      </p>
                      <p className="text-sm font-black">{formatExpression(reaction.expression)}</p>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] font-bold leading-relaxed">
                    {station.cards.find((card) => card.id === reaction.cardId)?.label ??
                      (
                        game.interactions.find(
                          (interaction) =>
                            interaction.source !== "nudge" && interaction.id === reaction.actionId,
                        ) as { studentText?: string } | undefined
                      )?.studentText ??
                      reaction.cardId}
                  </p>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-wider ${
                      reaction.isNoise ? "bg-pink-soft text-red-800" : "bg-mint-soft text-mint"
                    }`}
                  >
                    {reaction.isNoise ? "Not about you" : formatCause(reaction.cause)}
                  </span>
                  <p className="mt-2 text-[11px] font-semibold leading-relaxed text-muted-foreground">
                    {reaction.causeLabel}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="clay-card bg-card p-5 md:p-6" aria-labelledby="examiner-review-title">
        <SectionHeading
          eyebrow="Examiner questions"
          title="Answers and explanations"
          id="examiner-review-title"
        />
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {debrief.examinerQuestions.map(
            ({ question, answer, selectedLabels, correctLabels }, index) => (
              <article key={question.id} className="rounded-[24px] bg-muted/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-8 place-items-center rounded-full bg-card text-xs font-black shadow-sm">
                    {index + 1}
                  </span>
                  <span className="rounded-full bg-card px-2.5 py-1 font-mono text-xs font-black">
                    {answer?.unanswered ? "Not answered" : `${answer?.scorePercent ?? 0}%`}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-black leading-relaxed">{question.prompt}</h3>
                <AnswerList label="Your answer" values={selectedLabels} />
                <AnswerList label="Key points" values={correctLabels} correct />
                <p className="mt-3 border-t border-border/60 pt-3 text-xs font-semibold leading-relaxed text-muted-foreground">
                  {question.explanation}
                </p>
              </article>
            ),
          )}
        </div>
      </section>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  id,
  aside,
}: {
  eyebrow: string;
  title: string;
  id: string;
  aside?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-mint">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-xl font-black md:text-2xl">
          {title}
        </h2>
      </div>
      {aside && <p className="text-xs font-black text-muted-foreground">{aside}</p>}
    </div>
  );
}

function DebriefTimeline({ timeline }: { timeline: TimelineReview[] }) {
  const replay = timeline.filter((event) => event.type !== "door");
  return (
    <div className="mt-5 overflow-x-auto pb-3" tabIndex={0} aria-label="Scrollable OSCE timeline">
      <ol className="osce-debrief-timeline flex min-w-max px-2 pt-2">
        {replay.map((event) => (
          <li key={event.id} className="relative w-52 shrink-0 px-3 pt-9">
            <span
              className={`absolute left-3 top-1 z-10 grid size-6 place-items-center rounded-full border-[3px] border-card shadow-sm ${timelineTone(event)}`}
              aria-hidden="true"
            >
              {event.wastedSeconds > 0 ? (
                <AlertTriangle className="size-3" />
              ) : (
                <Clock3 className="size-3" />
              )}
            </span>
            <article
              className={`h-full rounded-2xl p-3 ${event.wastedSeconds > 0 ? "bg-pink-soft" : "bg-muted/70"}`}
            >
              <p className="font-mono text-[10px] font-black text-muted-foreground">
                {formatElapsed(event.elapsedSecond)}
              </p>
              <h3 className="mt-1 text-xs font-black leading-relaxed">{event.title}</h3>
              <p className="mt-1 line-clamp-4 text-[10px] font-semibold leading-relaxed text-muted-foreground">
                {event.detail}
              </p>
              {event.wastedSeconds > 0 && (
                <span className="mt-2 inline-flex rounded-full bg-card px-2 py-1 text-[9px] font-black uppercase tracking-wider text-red-800">
                  {event.wastedSeconds}s lost to poor technique
                </span>
              )}
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}

function timelineTone(event: TimelineReview): string {
  if (event.wastedSeconds > 0 || event.type === "critical_fail" || event.type === "cue_missed") {
    return "bg-pink text-white";
  }
  if (event.type === "cue_picked" || event.type === "result") return "bg-mint text-white";
  if (event.type === "clock_warning" || event.type === "curveball") return "bg-yellow";
  return "bg-lavender-soft text-lavender";
}

function CueStatus({ status }: { status: "not_triggered" | "picked" | "missed" | "active" }) {
  const presentation = {
    picked: ["Picked up", "bg-mint-soft text-mint"],
    missed: ["Missed", "bg-pink-soft text-red-800"],
    active: ["Window open at end", "bg-yellow-soft text-amber-900"],
    not_triggered: ["Not elicited", "bg-muted text-muted-foreground"],
  }[status];
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ${presentation[1]}`}
    >
      {presentation[0]}
    </span>
  );
}

function RapportGraph({
  points,
  clockSeconds,
}: {
  points: OsceState["rapportHistory"];
  clockSeconds: number;
}) {
  const x = (second: number) => 36 + (Math.min(clockSeconds, second) / clockSeconds) * 528;
  const y = (value: number) => 154 - (value / 100) * 120;
  const path = points
    .map((point, index) => `${index ? "L" : "M"}${x(point.elapsedSecond)} ${y(point.value)}`)
    .join(" ");
  const changed = points.filter((point) => point.delta !== 0);
  return (
    <div className="mt-4">
      <svg
        viewBox="0 0 600 180"
        role="img"
        aria-labelledby="rapport-graph-title rapport-graph-desc"
        className="w-full overflow-visible"
      >
        <title id="rapport-graph-title">Rapport over the consultation</title>
        <desc id="rapport-graph-desc">
          Rapport began at 50 and finished at {points.at(-1)?.value ?? 50} out of 100.
        </desc>
        {[25, 50, 75, 100].map((value) => (
          <g key={value}>
            <line
              x1="36"
              x2="564"
              y1={y(value)}
              y2={y(value)}
              stroke="currentColor"
              strokeOpacity=".1"
              strokeDasharray="5 6"
            />
            <text x="8" y={y(value) + 4} className="fill-muted-foreground text-[10px] font-bold">
              {value}
            </text>
          </g>
        ))}
        <path
          d={path}
          fill="none"
          stroke="#168d91"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((point) => (
          <circle
            key={`${point.actionNumber}:${point.elapsedSecond}`}
            cx={x(point.elapsedSecond)}
            cy={y(point.value)}
            r={point.delta === 0 ? 4 : 6}
            fill={point.delta < 0 ? "#d66a55" : "#168d91"}
            stroke="white"
            strokeWidth="3"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-2">
        {changed.map((point) => (
          <span
            key={`${point.actionNumber}:${point.elapsedSecond}`}
            className={`rounded-full px-2.5 py-1 text-[10px] font-black ${point.delta > 0 ? "bg-mint-soft text-mint" : "bg-pink-soft text-red-800"}`}
          >
            {point.delta > 0 ? "+" : ""}
            {point.delta} · {point.reason}
          </span>
        ))}
      </div>
    </div>
  );
}

function AnswerList({
  label,
  values,
  correct = false,
}: {
  label: string;
  values: string[];
  correct?: boolean;
}) {
  return (
    <div className="mt-3">
      <p className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <ul className="mt-1 space-y-1">
        {(values.length ? values : ["No answer recorded"]).map((value) => (
          <li
            key={value}
            className={`flex gap-1.5 text-[11px] font-bold leading-relaxed ${correct ? "text-mint" : "text-foreground"}`}
          >
            {correct ? (
              <Check className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            ) : (
              <span aria-hidden="true">•</span>
            )}
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatElapsed(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function formatExpression(value: string): string {
  return value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}

function formatCause(value: string): string {
  return value.replaceAll("_", " ");
}
