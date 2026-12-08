// Small presentational helpers shared across Exam Generator screens. Keeps the
// claymorphism styling (clay-card, blue/aqua family, yellow flashcard accents)
// consistent and the route files readable.
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft } from "lucide-react";
import { Drawer } from "vaul";

export type StepKey = 1 | 2 | 3;

const STEPS: { n: StepKey; label: string }[] = [
  { n: 1, label: "Upload notes" },
  { n: 2, label: "Build exam" },
  { n: 3, label: "Take exam" },
];

/** The 3-step progress header from the wireframes. Below `lg` it is the
 * compact Upload → Build → Take row; `complete` marks the current step done
 * there (the exam is built and ready to take). */
export function Stepper({ current, complete = false }: { current: StepKey; complete?: boolean }) {
  return (
    <>
      <CompactStepper current={current} complete={complete} />
      <div className="mb-6 hidden flex-wrap items-center gap-2 sm:gap-3 lg:flex">
        {STEPS.map((step, i) => {
          const done = step.n < current;
          const active = step.n === current;
          return (
            <div key={step.n} className="flex items-center gap-2 sm:gap-3">
              <div
                className={`flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide sm:text-xs ${
                  active ? "text-blue" : done ? "text-mint" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`flex size-6 items-center justify-center rounded-full text-[11px] ${
                    active
                      ? "bg-blue text-foreground"
                      : done
                        ? "bg-mint text-foreground"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {done ? <Check size={13} strokeWidth={3} /> : step.n}
                </span>
                {step.label}
              </div>
              {i < STEPS.length - 1 && (
                <span className="h-0.5 w-6 rounded-full bg-border sm:w-10" />
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

const SHORT_STEP_LABEL: Record<StepKey, string> = { 1: "Upload", 2: "Build", 3: "Take" };

function CompactStepper({ current, complete }: { current: StepKey; complete: boolean }) {
  return (
    <ol className="mb-5 flex items-center gap-2 lg:hidden" aria-label="Exam steps">
      {STEPS.map((step, i) => {
        const done = step.n < current || (complete && step.n === current);
        const active = step.n === current && !complete;
        return (
          <li key={step.n} className="contents">
            <span
              className={`flex shrink-0 items-center gap-1.5 text-[13px] font-extrabold ${
                done || active ? "text-[color:var(--case-mint-ink)]" : "text-muted-foreground"
              }`}
              aria-current={active ? "step" : undefined}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-[11px] font-black ${
                  done || active
                    ? "bg-mint text-[color:var(--case-mint-ink)]"
                    : "bg-card text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--border)]"
                }`}
              >
                {done ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : step.n}
              </span>
              {SHORT_STEP_LABEL[step.n]}
              {done && <span className="sr-only">(done)</span>}
            </span>
            {i < STEPS.length - 1 && (
              <span aria-hidden="true" className="h-0.5 min-w-3 flex-1 rounded-full bg-border" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

const TONES: Record<string, string> = {
  blue: "bg-blue-soft text-blue",
  yellow: "bg-yellow-soft text-[color:var(--case-yellow-ink)]",
  mint: "bg-mint-soft text-[color:var(--case-mint-ink)]",
  pink: "bg-pink-soft text-[color:var(--case-pink-ink)]",
  lavender: "bg-lavender-soft text-foreground",
  neutral: "bg-muted text-muted-foreground",
};

export function Chip({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/**
 * The phone / tablet app bar that replaces the site header during the
 * generate → take → results flow: back on the left, an optional centred title,
 * and screen-specific controls on the right. Hidden from `lg` up.
 */
export function ExamMobileHeader({
  title = "Exam Generator",
  backLabel = "Back to Exam Generator",
  end,
}: {
  title?: string | null;
  backLabel?: string;
  end?: ReactNode;
}) {
  return (
    <header className="exam-mobile-header">
      <Link to="/exams" aria-label={backLabel} className="exam-icon-button">
        <ChevronLeft className="size-5" aria-hidden="true" />
      </Link>
      {title ? <p className="exam-mobile-title">{title}</p> : <span />}
      <div className="flex justify-end">{end}</div>
    </header>
  );
}

/**
 * The bottom-anchored action area below `lg` (with a spacer so it never covers
 * the end of the page). It steps aside while the keyboard is up.
 */
export function MobileActionBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="exam-action-spacer" aria-hidden="true" />
      <div className="exam-action-bar">
        <div className="exam-action-bar-inner">{children}</div>
      </div>
    </>
  );
}

/** A native-style bottom sheet: drag handle, dimmed backdrop, swipe down,
 * tap outside or Escape to dismiss, and it rides above the keyboard. */
export function ExamSheet({
  open,
  onOpenChange,
  title,
  icon,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  icon?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="exam-sheet-overlay" />
        <Drawer.Content
          className="exam-sheet"
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div className="exam-sheet-handle" aria-hidden="true" />
          <div className="exam-sheet-body">
            <Drawer.Title className="flex items-center gap-2.5 font-display text-xl font-black">
              {icon}
              {title}
            </Drawer.Title>
            {description && (
              <Drawer.Description className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                {description}
              </Drawer.Description>
            )}
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export function StatTile({
  icon,
  value,
  label,
  color = "blue",
}: {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  color?: "blue" | "yellow" | "mint" | "pink" | "lavender";
}) {
  return (
    <div className={`clay-card bg-${color}-soft p-5 text-center max-lg:px-2 max-lg:py-3.5`}>
      <div className="mx-auto mb-1 flex size-10 items-center justify-center text-foreground max-lg:size-7 max-lg:[&_svg]:size-5">
        {icon}
      </div>
      <p className="font-display text-3xl font-black max-lg:text-[1.65rem] max-lg:leading-tight">
        {value}
      </p>
      <p className="mt-1 text-xs font-bold text-ink-soft max-lg:text-[11px] max-lg:leading-tight">
        {label}
      </p>
    </div>
  );
}

/** Horizontal progress bar matching the quiz feature. */
export function Bar({
  percent,
  tone = "blue",
  label,
}: {
  percent: number;
  tone?: "blue" | "mint" | "pink" | "yellow";
  /** Accessible name for the bar, when the text around it doesn't give one. */
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const fill: Record<string, string> = {
    blue: "bg-blue",
    mint: "bg-mint",
    pink: "bg-pink",
    yellow: "bg-yellow",
  };
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full bg-muted soft-inset"
      role="progressbar"
      aria-valuenow={clamped}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full ${fill[tone]} transition-[width] duration-500`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/** Desktop only: below `lg` the step row and the app bar already say where you are. */
export function PageEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-black uppercase tracking-widest text-blue max-lg:hidden">
      {children}
    </p>
  );
}
