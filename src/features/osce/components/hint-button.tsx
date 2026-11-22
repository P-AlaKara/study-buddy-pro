// The station Hint button (Practice) / Coach tip button (Learn). Each press
// asks the runner for one contextual hint and shows it in a small popover next
// to the button, so the station stays in view and the clock keeps running. An
// allowance is only used when a hint is actually given.
import { useRef, useState } from "react";
import { Lightbulb, LoaderCircle, RotateCcw, X } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import type { OsceMode } from "../schema.js";
import { studentErrorMessage } from "../student-error.js";

export type HintOutcome =
  | {
      kind: "hint";
      /** The area the hint is about, e.g. "History of symptom". */
      focus: string | null;
      text: string;
      /** Marks this hint deducted (0 in Learn). */
      cost: number;
      action?: { label: string; run: () => void };
    }
  | { kind: "none"; text: string };

type View =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; outcome: HintOutcome; number: number };

function marks(value: number): string {
  return `${value} mark${value === 1 ? "" : "s"}`;
}

export function HintButton({
  mode,
  used,
  total,
  nextCost,
  disabled = false,
  onRequest,
}: {
  mode: OsceMode;
  used: number;
  total: number;
  /** Marks the next hint will deduct (Practice). */
  nextCost: number;
  disabled?: boolean;
  onRequest: () => Promise<HintOutcome>;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const remaining = Math.max(0, total - used);
  const learn = mode === "learn";
  const noun = learn ? "Coach tip" : "Hint";
  const loading = view?.status === "loading";

  async function request() {
    setOpen(true);
    setView({ status: "loading" });
    const number = used + 1;
    try {
      const outcome = await onRequest();
      setView({ status: "done", outcome, number });
    } catch (error) {
      setView({
        status: "error",
        message: studentErrorMessage(error, "A hint isn't available right now."),
      });
    }
  }

  const label =
    remaining > 0
      ? `${noun} (${remaining} left)`
      : learn
        ? "No coach tips remaining"
        : "No hints remaining";
  const title = learn
    ? "Coach tips suggest a next step and don't affect your marks."
    : remaining > 0
      ? `Suggests a next step. Each hint is recorded in your marksheet (next: −${marks(nextCost)}).`
      : "You've used all three hints for this attempt.";

  return (
    <Popover open={open} onOpenChange={(next) => !next && setOpen(false)}>
      <PopoverAnchor asChild>
        <button
          ref={buttonRef}
          type="button"
          data-osce-tour="station-hint"
          disabled={disabled || loading || (remaining === 0 && !open)}
          onClick={() => (open ? setOpen(false) : void request())}
          aria-label={remaining > 0 ? `${noun}, ${remaining} left` : label}
          aria-expanded={open}
          title={title}
          className="clay-button inline-flex items-center gap-1.5 whitespace-nowrap bg-lavender-soft px-3.5 py-2 text-xs font-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Lightbulb className="size-4" aria-hidden="true" />
          {label}
        </button>
      </PopoverAnchor>
      <PopoverContent
        align="end"
        sideOffset={8}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => {
          // The button toggles the popover itself; don't let it count as "outside".
          if (buttonRef.current?.contains(event.target as Node)) event.preventDefault();
        }}
        className="w-[min(20rem,calc(100vw-1.5rem))] rounded-[22px] border-0 bg-card p-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-violet-800">
            <Lightbulb className="size-3.5" aria-hidden="true" />
            {view?.status === "done" && view.outcome.kind === "hint"
              ? `${noun} ${view.number} of ${total}${view.outcome.focus ? ` · ${view.outcome.focus}` : ""}`
              : noun}
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close hint"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <div aria-live="polite" className="mt-2">
          {view?.status === "loading" && (
            <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Finding a useful
              next step…
            </p>
          )}
          {view?.status === "error" && (
            <div>
              <p className="text-sm font-bold text-rose-900">{view.message}</p>
              <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                Your {learn ? "coach tip" : "hint"} allowance hasn't been used.
              </p>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => void request()}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-black hover:bg-lavender-soft"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" /> Try again
                </button>
              )}
            </div>
          )}
          {view?.status === "done" && view.outcome.kind === "none" && (
            <div>
              <p className="text-sm font-bold leading-relaxed">{view.outcome.text}</p>
              <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                Your {learn ? "coach tip" : "hint"} allowance hasn't been used.
              </p>
            </div>
          )}
          {view?.status === "done" && view.outcome.kind === "hint" && (
            <div>
              <p className="whitespace-pre-line text-sm font-bold leading-relaxed">
                {view.outcome.text}
              </p>
              {view.outcome.action && (
                <ActionButton action={view.outcome.action} onDone={() => setOpen(false)} />
              )}
              <p className="mt-3 border-t border-border/60 pt-2 text-[11px] font-bold text-muted-foreground">
                {view.outcome.cost > 0
                  ? `Recorded in your marksheet: −${marks(view.outcome.cost)}. ${remaining} left.`
                  : learn
                    ? `Coach tips don't affect your marks. ${remaining} left.`
                    : `${remaining} left.`}
              </p>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ActionButton({
  action,
  onDone,
}: {
  action: { label: string; run: () => void };
  onDone: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        action.run();
        onDone();
      }}
      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-lavender-soft px-3 py-1.5 text-xs font-black hover:bg-pink-soft"
    >
      {action.label}
    </button>
  );
}
