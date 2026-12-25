import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronRight, History, Layers, X } from "lucide-react";
import { choiceSummary, type LoggedChoice } from "../encounter-log.js";
import { TESTS_HELD_TITLE, type GameState } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import { categoryMeta } from "./case-constants.js";
import { TypingDots } from "./case-ui.js";
import { DR_AMBROSE, DrAmbrose } from "./dr-ambrose.js";
import { HudTip } from "./hud-tooltip.js";
import { resultMedia } from "./result-media.js";
import { formatEncounterClock } from "./patient-media.js";

/*
 * The phone / tablet encounter HUD (below `lg`), after the mobile reference:
 * the patient fills the stage between a native top bar and the dock; case
 * tools open in a drawer from the left and the interaction history in one
 * from the right; the clock, hints and commit sit on the stage itself. None
 * of this renders on desktop (the `.case-stage-*` and `.case-drawer` classes
 * only display below `lg`).
 */

/** Horizontal finger travel past which a drawer swipe closes it. */
const SWIPE_CLOSE_PX = 72;

/**
 * A side drawer floating between the top bar and the dock, like a native
 * navigation drawer. It stays mounted so opening and closing can slide;
 * while closed it is hidden and inert. The dock stays usable beside it.
 *
 * Opening moves focus to the drawer and Escape closes it; focus then returns
 * to whatever opened it. On touch screens it can also be swiped back towards
 * its edge.
 */
export function HudDrawer({
  id,
  side,
  open,
  label,
  onClose,
  className = "",
  children,
}: {
  id: string;
  side: "left" | "right";
  open: boolean;
  label: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const swipe = useRef<{ x: number; y: number; dx: number; tracking: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    // The panel stays mounted (it slides off-screen when closed).
    const panel = panelRef.current;
    const active = document.activeElement;
    returnFocus.current = active instanceof HTMLElement ? active : null;
    const frame = requestAnimationFrame(() => panel?.focus({ preventScroll: true }));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      const current = document.activeElement;
      if (panel && (panel.contains(current) || current === document.body)) {
        returnFocus.current?.focus({ preventScroll: true });
      }
    };
  }, [open]);

  function setOffset(px: number | null) {
    const panel = panelRef.current;
    if (!panel) return;
    if (px === null) {
      panel.style.removeProperty("transform");
      panel.style.removeProperty("transition");
    } else {
      panel.style.transform = `translateX(${px}px)`;
      panel.style.transition = "none";
    }
  }

  return (
    <div className="case-drawer" data-side={side} data-open={open ? "true" : "false"}>
      <div className="case-drawer-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-label={label}
        tabIndex={-1}
        inert={!open}
        className={`case-drawer-panel ${className}`}
        onPointerDown={(event) => {
          if (event.pointerType !== "touch") return;
          const target = event.target as HTMLElement;
          // Sliders, fields and anything that pans sideways keep the gesture.
          if (target.closest("input, textarea, select, [data-no-swipe], .overflow-x-auto")) return;
          swipe.current = { x: event.clientX, y: event.clientY, dx: 0, tracking: false };
        }}
        onPointerMove={(event) => {
          const state = swipe.current;
          if (!state) return;
          const dx = event.clientX - state.x;
          const dy = event.clientY - state.y;
          if (!state.tracking) {
            const towardEdge = side === "left" ? dx < 0 : dx > 0;
            if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
              swipe.current = null; // a vertical scroll
              return;
            }
            if (!towardEdge || Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
            state.tracking = true;
          }
          state.dx = side === "left" ? Math.min(0, dx) : Math.max(0, dx);
          setOffset(state.dx);
        }}
        onPointerUp={() => {
          const state = swipe.current;
          swipe.current = null;
          if (!state?.tracking) return;
          setOffset(null);
          if (Math.abs(state.dx) > SWIPE_CLOSE_PX) onClose();
        }}
        onPointerCancel={() => {
          swipe.current = null;
          setOffset(null);
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** The drawer header: icon tile, title, one line of context and a close button. */
export function DrawerHeader({
  icon,
  title,
  subtitle,
  closeLabel,
  closeTip,
  onClose,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  closeLabel: string;
  closeTip: string;
  onClose: () => void;
}) {
  return (
    <header className="flex items-center gap-3 px-4 pb-3 pt-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white/70 text-[var(--hud-brand)] shadow-sm">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-display text-lg font-black leading-tight text-[var(--hud-navy)]">
          {title}
        </h2>
        <p className="truncate text-[11px] font-bold text-[var(--hud-muted)]">{subtitle}</p>
      </div>
      <HudTip label={closeTip} align="end">
        <button
          type="button"
          onClick={onClose}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-white/70 text-slate-600 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hud-brand)]"
          aria-label={closeLabel}
        >
          <X className="size-[18px]" />
        </button>
      </HudTip>
    </header>
  );
}

/**
 * The row at the top of the stage: case tools (left drawer) and the
 * interaction history (right drawer). Badges count new findings and flag
 * history the student has not opened yet.
 */
export function StageTopRow({
  toolsOpen,
  historyOpen,
  unreadFindings,
  unseenHistory,
  onOpenTools,
  onOpenHistory,
}: {
  toolsOpen: boolean;
  historyOpen: boolean;
  unreadFindings: number;
  unseenHistory: boolean;
  onOpenTools: () => void;
  onOpenHistory: () => void;
}) {
  return (
    <div className="case-stage-top">
      <HudTip
        label="Case tools: patient chart, clinical notes, differentials and patient details"
        align="start"
      >
        <button
          type="button"
          onClick={onOpenTools}
          className="case-hud-icon case-stage-button grid"
          aria-label="Open case tools"
          aria-haspopup="dialog"
          aria-expanded={toolsOpen}
          aria-controls="case-tools-drawer"
          data-tour="tools-button"
        >
          <Layers className="size-5" />
          {unreadFindings > 0 && (
            <span className="case-stage-badge">
              {unreadFindings}
              <span className="sr-only"> new findings in the chart</span>
            </span>
          )}
        </button>
      </HudTip>

      <HudTip label="Interaction history: every question, finding and result, in order" align="end">
        <button
          type="button"
          onClick={onOpenHistory}
          className="case-hud-icon case-stage-button grid"
          aria-label="Open interaction history"
          aria-haspopup="dialog"
          aria-expanded={historyOpen}
          aria-controls="case-history-drawer"
          data-tour="history-button"
        >
          <History className="size-5" />
          {unseenHistory && (
            <span className="case-stage-dot">
              <span className="sr-only">New entries</span>
            </span>
          )}
        </button>
      </HudTip>
    </div>
  );
}

/**
 * The stage's bottom corners, as on desktop: Dr. Ambrose (hints, with its
 * popover opening upward) on the left and Commit diagnosis on the right.
 */
export function StageCorner({
  coachOpen,
  onToggleCoach,
  hintPanel,
  canCommit,
  commitReady,
  onCommit,
}: {
  coachOpen: boolean;
  onToggleCoach: () => void;
  hintPanel: ReactNode;
  canCommit: boolean;
  commitReady: boolean;
  onCommit: () => void;
}) {
  const hintRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef(onToggleCoach);
  toggleRef.current = onToggleCoach;

  // Tapping anywhere else, or Escape, puts the hint popover away.
  useEffect(() => {
    if (!coachOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!hintRef.current?.contains(event.target as Node)) toggleRef.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggleRef.current();
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [coachOpen]);

  return (
    <div className="case-stage-corner">
      <div ref={hintRef} className="case-stage-hint">
        {coachOpen && <div className="case-coach-popover case-stage-coach">{hintPanel}</div>}
        <HudTip
          label={`Ask ${DR_AMBROSE.name} for a hint. The first is free; later ones cost points.`}
          side="top"
          align="start"
        >
          <button
            type="button"
            onClick={onToggleCoach}
            aria-expanded={coachOpen}
            aria-label={`Request a hint from ${DR_AMBROSE.name}`}
            data-tour="hint"
            className="case-stage-hint-button"
          >
            <DrAmbrose expression="thinking" variant="logo" className="w-9 shrink-0" />
            <span aria-hidden="true">Hint</span>
          </button>
        </HudTip>
      </div>
      <button
        type="button"
        data-tour="commit"
        onClick={onCommit}
        disabled={!canCommit}
        className={`case-primary-button case-stage-commit ${commitReady ? "case-commit-ready" : ""}`}
      >
        <span className="grid size-6 place-items-center rounded-full bg-white/20">
          <Check className="size-4" />
        </span>
        Commit diagnosis
      </button>
    </div>
  );
}

/**
 * Phones and tablets keep the history in a drawer, so the reply or result of
 * the latest action is shown here, just above the vitals (and the action
 * sheet), until the student dismisses it or acts again. Tapping it opens the
 * full history; a finding it added to the chart is one tap away.
 */
export function LatestResponse({
  caseDefinition,
  game,
  choices,
  pendingLabel,
  findingAdded,
  announce,
  onOpenHistory,
  onOpenChart,
  onDismiss,
}: {
  caseDefinition: MedicalCase;
  game: GameState;
  /** What the last action showed: several results when tests were ordered together. */
  choices: readonly LoggedChoice[];
  /** The history topic the patient is answering, if any. */
  pendingLabel: string | undefined;
  findingAdded: boolean;
  /** Read new responses aloud (off while the history drawer, which does, is open). */
  announce: boolean;
  onOpenHistory: () => void;
  onOpenChart: () => void;
  onDismiss: () => void;
}) {
  const latest = choices.at(-1);
  const [single] = choices;
  const typing = pendingLabel !== undefined;
  if (!typing && !latest) return null;
  const meta = categoryMeta[typing ? "ask" : (latest?.category ?? "ask")];
  const Icon = meta.icon;
  const title = typing ? pendingLabel : choices.length === 1 ? single?.name : undefined;
  const results = typing ? [] : choices.flatMap((choice) => choice.results);
  // Tests held back when the patient changed: say so where the student is looking.
  const held =
    game.timeline.at(-1)?.title === TESTS_HELD_TITLE ? game.timeline.at(-1)?.detail : null;
  const extra = typing
    ? null
    : (held ??
      (results.some(({ result }) => result.type === "lab_table" && result.labs?.length)
        ? "The full results table is in the history."
        : results.some(({ result }) => resultMedia(caseDefinition, result))
          ? "The image is in the history."
          : null));
  const time = formatEncounterClock(
    caseDefinition.setting,
    typing ? game.timeMinute : (latest?.minute ?? game.timeMinute),
  );

  return (
    <div className="case-stage-peek" style={{ "--dot": meta.color } as CSSProperties}>
      <button type="button" className="case-stage-peek-main" onClick={onOpenHistory}>
        <span className="case-stage-peek-label">
          <span className="case-stage-peek-icon" aria-hidden="true">
            <Icon className="size-3" />
          </span>
          <span className="truncate">
            {meta.label}
            {title && ` · ${title}`}
          </span>
          <span className="shrink-0 font-mono text-[10px] font-bold tracking-normal text-[var(--hud-muted)]">
            {time}
          </span>
        </span>
        <span className="case-stage-peek-text" aria-live={announce ? "polite" : "off"}>
          {typing ? (
            <span className="inline-flex py-1">
              <TypingDots />
              <span className="sr-only">The patient is answering</span>
            </span>
          ) : choices.length === 1 && single ? (
            choiceSummary(single)
          ) : (
            choices.map((choice) => (
              <span key={choice.id} className="block">
                <strong>{choice.label}:</strong> {choiceSummary(choice)}
              </span>
            ))
          )}
        </span>
        {extra && <span className="case-stage-peek-extra">{extra}</span>}
      </button>
      <div className="case-stage-peek-footer">
        {!typing && findingAdded && (
          <button type="button" className="case-stage-peek-chip" onClick={onOpenChart}>
            <Check className="size-3.5" aria-hidden="true" /> Added to chart
            <span className="sr-only">: view the patient chart</span>
          </button>
        )}
        <button type="button" className="case-stage-peek-link" onClick={onOpenHistory}>
          Full history <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <HudTip label="Hide this response. It stays in the history." side="top" align="end">
        <button
          type="button"
          className="case-stage-peek-dismiss"
          onClick={onDismiss}
          aria-label="Hide the latest response"
        >
          <X className="size-3.5" />
        </button>
      </HudTip>
    </div>
  );
}
