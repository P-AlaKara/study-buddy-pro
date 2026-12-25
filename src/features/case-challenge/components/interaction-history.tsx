import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Flag,
  HeartPulse,
  Lightbulb,
  ListChecks,
  Maximize2,
  Minimize2,
  X,
  XCircle,
} from "lucide-react";
import { EXAM_SYSTEMS, catalogueEntry } from "../catalogue/index.js";
import { encounterLog, type LoggedChoice } from "../encounter-log.js";
import type { GameState, TimelineEvent } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import { categoryMeta } from "./case-constants.js";
import { TypingDots } from "./case-ui.js";
import { ChoiceResult, FindingRows, ResultExtras } from "./choice-result.js";
import { formatEncounterClock } from "./patient-media.js";
import { HudTip } from "./hud-tooltip.js";

/** One node on the vertical encounter timeline. */
function TimelineNode({
  color,
  icon: Icon,
  label,
  time,
  children,
}: {
  color: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  time: string;
  children: ReactNode;
}) {
  return (
    <li className="case-tl-node" style={{ "--dot": color } as CSSProperties}>
      <span className="case-tl-dot" aria-hidden="true">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p
            className="case-tl-label truncate text-[10px] font-black uppercase tracking-[0.12em]"
            style={{ color }}
          >
            {label}
          </p>
          <time className="case-tl-time shrink-0 font-mono text-[10px] font-bold text-slate-400">
            {time}
          </time>
        </div>
        <div className="case-tl-body mt-1.5">{children}</div>
      </div>
    </li>
  );
}

/** Findings from several parts of one system's examination, as one entry. */
function ExaminationResult({
  choices,
  caseDefinition,
}: {
  choices: readonly LoggedChoice[];
  caseDefinition: MedicalCase;
}) {
  return (
    <div className="space-y-2">
      <FindingRows
        rows={choices.map((choice) => ({
          label: choice.label,
          value: choice.notApplicable
            ? "Not applicable"
            : [
                ...choice.findings.map(({ label, value }) => `${label}: ${value}.`),
                ...choice.text,
              ].join(" "),
        }))}
      />
      {choices.flatMap((choice) =>
        choice.results.map(({ action, result }) => (
          <ResultExtras key={action.id} result={result} caseDefinition={caseDefinition} />
        )),
      )}
    </div>
  );
}

function examinedSystem(choice: LoggedChoice): string {
  const entry = catalogueEntry(choice.id);
  const system =
    entry?.kind === "examination"
      ? EXAM_SYSTEMS.find((candidate) => candidate.id === entry.system)
      : undefined;
  return system ? `${system.label} examination` : "Examination";
}

const SYSTEM_META: Partial<
  Record<
    TimelineEvent["type"],
    { label: string; color: string; icon: ComponentType<{ className?: string }> }
  >
> = {
  deterioration: { label: "Deterioration", color: "var(--case-critical)", icon: AlertTriangle },
  warning: { label: "Warning", color: "var(--case-orange)", icon: AlertTriangle },
  hint: { label: "Hint", color: "var(--case-yellow)", icon: Lightbulb },
  differential: { label: "Differential", color: "var(--case-blue)", icon: ListChecks },
  commit: { label: "Diagnosis committed", color: "var(--case-accent)", icon: Flag },
  outcome: { label: "Outcome", color: "var(--case-accent)", icon: CheckCircle2 },
};

/** Expand a single engine event into one or more timeline nodes. */
function nodesForEvent(
  event: TimelineEvent,
  caseDefinition: MedicalCase,
  log: readonly LoggedChoice[],
): ReactNode[] {
  const time = formatEncounterClock(caseDefinition.setting, event.timeMinute);

  if (event.type === "hook") {
    return [
      <TimelineNode
        key={event.id}
        color="var(--case-accent)"
        icon={HeartPulse}
        label="Opening presentation"
        time={time}
      >
        <p className="rounded-2xl rounded-tl-md bg-[var(--case-accent-soft)] px-3.5 py-2.5 text-[13px] font-bold leading-relaxed text-slate-800">
          {event.detail}
        </p>
      </TimelineNode>,
    ];
  }

  if (event.type === "case_started") {
    return [
      <li key={event.id} className="case-tl-divider">
        <span>Encounter started · {time}</span>
      </li>,
    ];
  }

  if (event.type === "action" && event.actionId) {
    const choice = log.find(({ results }) => results[0]?.action.id === event.actionId);
    if (!choice) return [];
    const meta = categoryMeta[choice.category];
    // Parts of an examination carried out together read as one entry.
    const together =
      choice.category === "examine" && choice.step !== undefined
        ? log.filter((other) => other.category === "examine" && other.step === choice.step)
        : [choice];
    if (together[0] !== choice) return [];
    const title = together.length > 1 ? examinedSystem(choice) : choice.name;

    return [
      <TimelineNode
        key={event.id}
        color={meta.color}
        icon={meta.icon}
        label={meta.label}
        time={time}
      >
        <h3 className="case-tl-title">{title}</h3>
        {together.length > 1 ? (
          <ExaminationResult choices={together} caseDefinition={caseDefinition} />
        ) : (
          <ChoiceResult choice={choice} caseDefinition={caseDefinition} />
        )}
      </TimelineNode>,
    ];
  }

  const meta = SYSTEM_META[event.type];
  if (!meta) return [];
  const isLost = event.type === "outcome" && /lost|missed/i.test(event.title);
  const color = isLost ? "var(--case-critical)" : meta.color;
  const Icon = isLost ? XCircle : meta.icon;

  return [
    <TimelineNode key={event.id} color={color} icon={Icon} label={meta.label} time={time}>
      <p className="text-[13px] font-black leading-snug text-slate-800">{event.title}</p>
      {event.detail && (
        <p className="mt-0.5 text-[12px] font-bold leading-relaxed text-slate-600">
          {event.detail}
        </p>
      )}
    </TimelineNode>,
  ];
}

export function InteractionHistory({
  caseDefinition,
  game,
  pendingLabel,
  expanded,
  onToggleExpand,
  onClose,
  active,
  className = "",
}: {
  caseDefinition: MedicalCase;
  game: GameState;
  /** The history topic the patient is answering, if any. */
  pendingLabel: string | undefined;
  expanded?: boolean | undefined;
  onToggleExpand?: (() => void) | undefined;
  /** Phone / tablet drawer: show a close button in the header. */
  onClose?: (() => void) | undefined;
  /**
   * Phone / tablet drawer: whether it is open. Each opening lands on the
   * latest entry; the reader can then scroll back through everything.
   */
  active?: boolean | undefined;
  className?: string | undefined;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [followingLatest, setFollowingLatest] = useState(true);

  // The complete, chronological encounter log, never filtered by clinical stage.
  // "Finding logged" (clue) events are left out: the finding toast already
  // announces them and they live in the patient chart.
  const events = game.timeline.filter((event) => event.type !== "clue");
  const log = encounterLog(game, caseDefinition);
  const nodes = events.flatMap((event) => nodesForEvent(event, caseDefinition, log));

  function scrollToLatest(behavior: ScrollBehavior = "smooth") {
    const node = scrollRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior });
    setFollowingLatest(true);
  }

  // Auto-scroll only when the reader is already near the bottom; otherwise their
  // position is preserved and a "jump to latest" affordance appears.
  useEffect(() => {
    if (!followingLatest) return;
    const frame = requestAnimationFrame(() => scrollToLatest("smooth"));
    return () => cancelAnimationFrame(frame);
  }, [game.timeline.length, pendingLabel, followingLatest]);

  // The drawer copy opens on the latest entry, without animating the whole log.
  useEffect(() => {
    if (!active) return;
    scrollToLatest("instant");
  }, [active]);

  return (
    <section
      className={`case-panel case-history-panel ${className}`}
      aria-label="Patient interaction history"
      data-tour="history"
    >
      <header className="case-history-header flex items-center gap-3 border-b border-[var(--case-border)] px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-[var(--case-accent-soft)] text-[var(--case-accent-ink)]">
          <HeartPulse className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-black leading-tight text-slate-900">Interaction history</h2>
          <p className="text-[10px] font-bold text-slate-500">
            {game.phase === "hook" ? "Handover" : "Complete encounter log"} · {events.length} events
          </p>
        </div>
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="hidden size-8 place-items-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--case-accent)] xl:grid"
            aria-label={expanded ? "Retract history panel" : "Enlarge history panel"}
            aria-pressed={expanded}
          >
            {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
        )}
        {onClose && (
          <HudTip label="Close the history and return to the patient" align="end">
            <button
              type="button"
              onClick={onClose}
              className="grid size-10 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Close interaction history"
            >
              <X className="size-[18px]" />
            </button>
          </HudTip>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          className="case-history-scroll h-full overflow-y-auto px-4 py-4"
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Chronological clinical interaction"
          onScroll={(event) => {
            const target = event.currentTarget;
            const distanceFromBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
            setFollowingLatest(distanceFromBottom < 56);
          }}
        >
          <ol className="case-tl">
            {nodes}

            {game.phase === "investigate" &&
              game.completedActions.length === 0 &&
              !pendingLabel && (
                <li className="py-3 text-center text-sm font-bold text-slate-500">
                  Take a history, examine or investigate to begin.
                </li>
              )}

            {pendingLabel && (
              <TimelineNode
                color={categoryMeta.ask.color}
                icon={categoryMeta.ask.icon}
                label={categoryMeta.ask.label}
                time={formatEncounterClock(caseDefinition.setting, game.timeMinute)}
              >
                <h3 className="case-tl-title">{pendingLabel}</h3>
                <span className="inline-flex rounded-2xl rounded-tl-md bg-[var(--case-accent-soft)] px-3.5 py-3">
                  <TypingDots />
                </span>
              </TimelineNode>
            )}
          </ol>
        </div>

        {!followingLatest && (
          <button
            type="button"
            onClick={() => scrollToLatest()}
            className="absolute bottom-3 right-3 rounded-full bg-slate-900 px-3 py-2 text-xs font-black text-white shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--case-accent)]"
          >
            Jump to latest <ChevronDown className="ml-1 inline size-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
