// The OSCE onboarding tour. It lives in the /osce layout so it can follow the
// student from page to page: each OSCE screen registers what it is
// (`useOsceTourPage`) and the tour shows that page's steps, spotlighting the
// real controls. Steps that need the student to act (choose a station, enter
// the room…) leave the highlighted control clickable and move on when the page
// changes. While the tour is open on a timed page the station clock is paused
// (`useOsceTourClockPaused`), and it never submits anything on the student's
// behalf.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Compass, PauseCircle, X } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import {
  CARD_MAX_WIDTH,
  findTarget,
  placeCard,
  sameRect,
  spotlightRect,
  type Rect,
} from "@/lib/tour-geometry";
import {
  AUTO_START_PAGES,
  stepsForPage,
  TIMED_TOUR_PAGES,
  TOUR_STAGES,
  welcomeStep,
  type OsceTourPage,
  type OsceTourPageInfo,
  type OsceTourStep,
} from "./tour-steps.js";
import {
  hasSeenOsceTour,
  markOsceTourSeen,
  readOsceTourProgress,
  writeOsceTourProgress,
  type OsceTourProgress,
} from "./tour-storage.js";

const TOUR_ATTRIBUTE = "data-osce-tour";

interface OsceTourContextValue {
  register: (info: OsceTourPageInfo) => number;
  unregister: (token: number) => void;
  start: () => void;
  clockPaused: boolean;
}

const OsceTourContext = createContext<OsceTourContextValue | null>(null);

function freshProgress(page: OsceTourPage | null): OsceTourProgress {
  return { version: 1, active: true, page, index: 0, waiting: false, welcome: true, seen: [] };
}

export function OsceTourProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const userKey = user?.id ?? (isLoading ? null : "signed-out");
  const [current, setCurrent] = useState<{ token: number; info: OsceTourPageInfo } | null>(null);
  const [progress, setProgress] = useState<OsceTourProgress | null>(null);
  const [notice, setNotice] = useState(false);
  const tokenRef = useRef(0);
  const restoredRef = useRef(false);
  const autoCheckedRef = useRef(false);
  const autoTimerRef = useRef<number | undefined>(undefined);
  const currentRef = useRef(current);
  currentRef.current = current;

  const info = current?.info ?? null;
  const page = info?.page ?? null;

  // Resume a tour in progress for this student (after a reload).
  useEffect(() => {
    if (!userKey || restoredRef.current) return;
    restoredRef.current = true;
    const saved = readOsceTourProgress(userKey);
    if (saved) setProgress(saved);
  }, [userKey]);

  useEffect(() => {
    if (userKey && restoredRef.current) writeOsceTourProgress(userKey, progress);
  }, [progress, userKey]);

  // Follow the student: a new page shows its steps (once); pages already
  // covered keep the tour out of the way.
  useEffect(() => {
    if (!page) return;
    setProgress((previous) => {
      if (!previous?.active || previous.page === page) return previous;
      if (previous.page === null) return { ...previous, page };
      const seen = previous.seen.includes(previous.page)
        ? previous.seen
        : [...previous.seen, previous.page];
      return {
        ...previous,
        seen,
        page,
        index: 0,
        welcome: false,
        waiting: seen.includes(page),
      };
    });
  }, [page]);

  // First visit: start by itself on the hub, a scenario list or station setup
  // (never in the middle of a running station).
  useEffect(() => {
    if (!userKey || autoCheckedRef.current || !page || !AUTO_START_PAGES.has(page)) return;
    autoCheckedRef.current = true;
    if (readOsceTourProgress(userKey) || hasSeenOsceTour(userKey)) return;
    autoTimerRef.current = window.setTimeout(() => {
      setProgress((previous) =>
        previous?.active ? previous : freshProgress(currentRef.current?.info.page ?? null),
      );
    }, 700);
  }, [page, userKey]);
  useEffect(() => () => window.clearTimeout(autoTimerRef.current), []);

  const register = useCallback((next: OsceTourPageInfo) => {
    tokenRef.current += 1;
    const token = tokenRef.current;
    setCurrent({ token, info: next });
    return token;
  }, []);
  const unregister = useCallback((token: number) => {
    setCurrent((existing) => (existing?.token === token ? null : existing));
  }, []);

  const start = useCallback(() => {
    const here = currentRef.current?.info ?? null;
    // Opening the tour pauses the clock, so it stays shut during an Exam-mode
    // station to keep its timing authentic.
    if (here && TIMED_TOUR_PAGES.has(here.page) && here.mode === "exam") {
      setNotice(true);
      return;
    }
    window.clearTimeout(autoTimerRef.current);
    setProgress(freshProgress(here?.page ?? null));
  }, []);

  const finish = useCallback(
    (how: "done" | "skipped") => {
      if (userKey) markOsceTourSeen(userKey, how);
      setProgress(null);
    },
    [userKey],
  );

  const visible = Boolean(
    progress?.active && !progress.waiting && info && progress.page === info.page,
  );
  const steps = useMemo<OsceTourStep[]>(() => {
    if (!visible || !info) return [];
    return [...(progress?.welcome ? [welcomeStep(info)] : []), ...stepsForPage(info)];
  }, [info, progress?.welcome, visible]);
  const index = Math.min(progress?.index ?? 0, Math.max(0, steps.length - 1));
  const clockPaused = visible && Boolean(info && TIMED_TOUR_PAGES.has(info.page));

  const goNext = useCallback(() => {
    if (!progress || !info) return;
    if (index < steps.length - 1) {
      setProgress({ ...progress, index: index + 1 });
    } else if (info.page === "debrief") {
      finish("done");
    } else {
      setProgress({
        ...progress,
        waiting: true,
        welcome: false,
        seen: progress.seen.includes(info.page) ? progress.seen : [...progress.seen, info.page],
      });
    }
  }, [finish, index, info, progress, steps.length]);
  const goBack = useCallback(() => {
    if (progress && index > 0) setProgress({ ...progress, index: index - 1 });
  }, [index, progress]);

  const value = useMemo<OsceTourContextValue>(
    () => ({ register, unregister, start, clockPaused }),
    [clockPaused, register, start, unregister],
  );

  const step = steps[index];
  const stageIndex = info ? TOUR_STAGES.findIndex((stage) => stage.pages.includes(info.page)) : -1;

  return (
    <OsceTourContext.Provider value={value}>
      {children}
      {typeof document !== "undefined" &&
        visible &&
        step &&
        info &&
        createPortal(
          <TourOverlay
            key={info.page}
            step={step}
            stepNumber={index + 1}
            stepCount={steps.length}
            stageIndex={stageIndex}
            clockPaused={clockPaused}
            onNext={goNext}
            onBack={goBack}
            onSkip={() => finish("skipped")}
          />,
          document.body,
        )}
      {typeof document !== "undefined" &&
        notice &&
        createPortal(<ExamNotice onClose={() => setNotice(false)} />, document.body)}
    </OsceTourContext.Provider>
  );
}

/** Tell the tour which OSCE page is on screen (no-op outside the OSCE layout). */
export function useOsceTourPage(info: OsceTourPageInfo | null): void {
  const context = useContext(OsceTourContext);
  const register = context?.register;
  const unregister = context?.unregister;
  const key = info ? JSON.stringify(info) : null;
  useEffect(() => {
    if (!register || !unregister || !key) return;
    const token = register(JSON.parse(key) as OsceTourPageInfo);
    return () => unregister(token);
  }, [key, register, unregister]);
}

/** True while the tour is open over a timed page: station clocks must not run. */
export function useOsceTourClockPaused(): boolean {
  return useContext(OsceTourContext)?.clockPaused ?? false;
}

export function OsceTourButton({
  variant = "pill",
  className = "",
}: {
  /** `icon`: the round 44px button in the compact (below `lg`) app bars. */
  variant?: "pill" | "compact" | "hero" | "icon";
  className?: string;
}) {
  const context = useContext(OsceTourContext);
  if (!context) return null;
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={context.start}
        aria-label="Take a tour"
        className={`compact-icon-button ${className}`}
      >
        <Compass className="size-5" aria-hidden="true" />
      </button>
    );
  }
  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={context.start}
        aria-label="Take a tour"
        title="Take a tour"
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-black text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${className}`}
      >
        <Compass className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Tour</span>
      </button>
    );
  }
  if (variant === "hero") {
    return (
      <button
        type="button"
        onClick={context.start}
        className={`clay-button inline-flex items-center gap-2 bg-card/85 px-5 py-3 text-sm font-black ${className}`}
      >
        <Compass className="size-4" aria-hidden="true" /> Take a tour
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={context.start}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-card px-3 py-1.5 text-xs font-black text-foreground shadow-sm transition-colors hover:bg-lavender-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${className}`}
    >
      <Compass className="size-3.5" aria-hidden="true" /> Take a tour
    </button>
  );
}

/** `**bold**` → <strong>; everything else is plain text. */
function renderCopy(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index} className="font-black text-foreground">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      ),
    );
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

function TourOverlay({
  step,
  stepNumber,
  stepCount,
  stageIndex,
  clockPaused,
  onNext,
  onBack,
  onSkip,
}: {
  step: OsceTourStep;
  stepNumber: number;
  stepCount: number;
  stageIndex: number;
  clockPaused: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const [spot, setSpot] = useState<Rect | null>(null);
  const [cardSize, setCardSize] = useState({ width: CARD_MAX_WIDTH, height: 240 });
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const waiting = Boolean(step.waitFor);
  /** The highlighted control is usable during this step. */
  const handsOn = waiting || Boolean(step.interactive);
  const isFirst = stepNumber === 1;

  // Track the spotlit element every frame so the ring follows scrolling,
  // sheets and layout changes.
  useEffect(() => {
    let frame = 0;
    let last: Rect | null | undefined;
    let scrolledFor: HTMLElement | null = null;
    const tick = () => {
      const element = step.targets?.length ? findTarget(step.targets, TOUR_ATTRIBUTE) : null;
      if (element && scrolledFor !== element) {
        scrolledFor = element;
        const box = element.getBoundingClientRect();
        const inView = box.top >= 72 && box.bottom <= window.innerHeight - 16;
        if (!inView) {
          element.scrollIntoView({
            block: box.height > window.innerHeight * 0.6 ? "start" : "center",
            behavior: "smooth",
          });
        }
      }
      const next = element ? spotlightRect(element) : null;
      if (last === undefined || !sameRect(last, next)) {
        last = next;
        setSpot(next);
      }
      setViewport((existing) =>
        existing.width === window.innerWidth && existing.height === window.innerHeight
          ? existing
          : { width: window.innerWidth, height: window.innerHeight },
      );
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // Measure the card so it can sit beside the spotlight without covering it.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = card;
      setCardSize((existing) =>
        existing.width === width && existing.height === height ? existing : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [step]);

  // Keyboard users land on the main button (or the card, when the next move is theirs).
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      (waiting ? cardRef.current : primaryRef.current)?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [step, waiting]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSkip();
        return;
      }
      // Hands-on steps leave the keyboard to the page.
      if (handsOn || isTypingTarget(event.target)) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        onNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onBack();
      } else if (event.key === "Tab") {
        // Keep focus inside the card while the rest of the page is blocked.
        const focusable = cardRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled)");
        if (!focusable?.length) return;
        const first = focusable[0]!;
        const lastButton = focusable[focusable.length - 1]!;
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !cardRef.current?.contains(active))) {
          event.preventDefault();
          lastButton.focus();
        } else if (
          !event.shiftKey &&
          (active === lastButton || !cardRef.current?.contains(active))
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [handsOn, onBack, onNext, onSkip]);

  const placement = placeCard(spot, cardSize, viewport);
  const titleId = `osce-tour-title-${step.id}`;
  const bodyId = `osce-tour-body-${step.id}`;
  const stage = TOUR_STAGES[stageIndex];

  return (
    <div className="osce-tour">
      {handsOn ? (
        // Only the highlighted control stays usable; everything around it is blocked.
        spot && (
          <>
            <div
              className="osce-tour-blocker"
              style={{ top: 0, left: 0, right: 0, height: spot.top }}
            />
            <div
              className="osce-tour-blocker"
              style={{ top: spot.top + spot.height, left: 0, right: 0, bottom: 0 }}
            />
            <div
              className="osce-tour-blocker"
              style={{ top: spot.top, left: 0, width: spot.left, height: spot.height }}
            />
            <div
              className="osce-tour-blocker"
              style={{ top: spot.top, left: spot.left + spot.width, right: 0, height: spot.height }}
            />
          </>
        )
      ) : (
        <div
          className="osce-tour-blocker"
          style={{ inset: 0 }}
          data-dim={spot ? "false" : "true"}
          aria-hidden="true"
        />
      )}
      {spot && (
        <div
          className="osce-tour-spotlight"
          aria-hidden="true"
          style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal={handsOn ? undefined : true}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="osce-tour-card focus-visible:outline-none"
        style={{ top: placement.top, left: placement.left, width: placement.width }}
      >
        <div className="flex items-center gap-3">
          <DrAmbrose expression="encouraging" variant="logo" className="-my-1 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-black uppercase tracking-[0.14em] text-pink">
              {stage ? `${stage.label} · ` : ""}
              {stepNumber} of {stepCount}
            </p>
            <ol className="mt-1.5 flex gap-1" aria-label="Tour stages">
              {TOUR_STAGES.map((entry, position) => (
                <li
                  key={entry.label}
                  className={`h-1.5 flex-1 rounded-full ${position < stageIndex ? "bg-mint" : position === stageIndex ? "progress-gradient" : "bg-muted"}`}
                >
                  <span className="sr-only">
                    {entry.label}
                    {position === stageIndex
                      ? " (current)"
                      : position < stageIndex
                        ? " (done)"
                        : ""}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
            aria-label="Exit the tour"
          >
            <X className="size-4" />
          </button>
        </div>

        <h2 id={titleId} className="mt-3 font-display text-lg font-black leading-tight">
          {step.title}
        </h2>
        <div id={bodyId} className="mt-1.5 space-y-2">
          {step.body.map((paragraph) => (
            <p
              key={paragraph}
              className="text-[13px] font-semibold leading-relaxed text-muted-foreground"
            >
              {renderCopy(paragraph)}
            </p>
          ))}
        </div>
        {clockPaused && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-yellow-soft px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-900">
            <PauseCircle className="size-3.5" aria-hidden="true" /> Clock paused during the tour
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          {isFirst ? (
            <button
              type="button"
              onClick={onSkip}
              className="rounded-full px-2 py-2 text-xs font-black text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
            >
              Skip tour
            </button>
          ) : (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded-full px-2 py-2 text-xs font-black text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Back
            </button>
          )}
          {waiting ? (
            <p className="rounded-full bg-pink-soft px-3 py-2 text-right text-xs font-black text-rose-800">
              {step.waitFor}
            </p>
          ) : (
            <button
              ref={primaryRef}
              type="button"
              onClick={onNext}
              className="clay-button inline-flex items-center gap-1.5 bg-pink px-4 py-2.5 text-sm font-black text-primary-foreground"
            >
              {step.primaryLabel ?? "Next"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {isFirst && !waiting && (
          <p className="mt-3 text-[11px] font-bold leading-snug text-muted-foreground">
            You can replay the tour at any time with <span className="font-black">Take a tour</span>
            .
          </p>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {step.title}
      </p>
    </div>
  );
}

function ExamNotice({ onClose }: { onClose: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    buttonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return (
    <div className="osce-tour grid place-items-center p-3">
      <div className="osce-tour-blocker" style={{ inset: 0 }} data-dim="true" onClick={onClose} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="osce-tour-exam-title"
        aria-describedby="osce-tour-exam-body"
        className="osce-tour-card"
        style={{ position: "relative", width: "min(22rem, 100%)" }}
      >
        <h2 id="osce-tour-exam-title" className="font-display text-lg font-black leading-tight">
          The tour waits until after this station
        </h2>
        <p
          id="osce-tour-exam-body"
          className="mt-1.5 text-[13px] font-semibold leading-relaxed text-muted-foreground"
        >
          Opening the tour pauses the station clock, so it isn't available during an Exam-mode
          station. Your attempt continues as normal; take the tour from the OSCE page afterwards.
        </p>
        <div className="mt-4 flex justify-end">
          <button
            ref={buttonRef}
            type="button"
            onClick={onClose}
            className="clay-button inline-flex items-center gap-1.5 bg-pink px-4 py-2.5 text-sm font-black text-primary-foreground"
          >
            Back to the station
          </button>
        </div>
      </div>
    </div>
  );
}
