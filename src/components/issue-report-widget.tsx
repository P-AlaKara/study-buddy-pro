import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  Bug,
  CircleCheck,
  CircleHelp,
  FileWarning,
  Flag,
  KeyRound,
  Loader2,
  Send,
  X,
  type LucideIcon,
} from "lucide-react";
import { submitIssue } from "@/features/issues/issues.functions";
import {
  ISSUE_CATEGORY_IDS,
  ISSUE_CATEGORY_LABELS,
  ISSUE_DESCRIPTION_MAX,
  currentPageUrl,
  type IssueCategory,
} from "@/features/issues/issues";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";

const OPEN_ISSUE_REPORT_EVENT = "jua:open-issue-report";

const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  bug: Bug,
  account: KeyRound,
  content: FileWarning,
  other: CircleHelp,
};

/** Header button, next to FeedbackButton; opens the form mounted at the root. */
export function IssueReportButton({ className = "" }: { className?: string }) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_ISSUE_REPORT_EVENT))}
            aria-label="Report an issue"
            aria-haspopup="dialog"
            className={`clay-button flex size-11 shrink-0 items-center justify-center bg-card sm:size-10 ${className}`}
          >
            <Flag size={18} aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Report an issue</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function IssueReportWidget() {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const descriptionId = useId();

  useEffect(() => {
    const openForm = () => {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setCategory(null);
      setDescription("");
      setError("");
      setSubmitted(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_ISSUE_REPORT_EVENT, openForm);
    return () => window.removeEventListener(OPEN_ISSUE_REPORT_EVENT, openForm);
  }, []);

  // Move focus into the dialog, close on Escape, and hand focus back after.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [open]);

  const canSubmit = category !== null && description.trim().length > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (category === null || !canSubmit || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await submitIssue({
        data: {
          category,
          description: description.trim(),
          page_url: typeof window !== "undefined" ? currentPageUrl(window.location) : null,
        },
      });
    } catch (e) {
      logProblem("Issue report: submit", e);
      setError(
        userMessage(e, "We couldn't send your report just now. Please try again in a moment."),
      );
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    setSubmitted(true);
  }

  if (!open) return null;

  return (
    // Same shell as the feedback form: bottom sheet on mobile, centered modal on desktop.
    <div
      className="sheet-scrim fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-foreground/30 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Report an issue"
        className={`mobile-sheet w-full rounded-t-[28px] bg-card shadow-2xl outline-none sm:max-w-lg sm:rounded-[24px] ${isMobile ? "max-h-[90dvh] overflow-y-auto" : ""}`}
      >
        {submitted ? (
          <div className="p-7 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-mint-soft">
              <CircleCheck className="text-mint" />
            </span>
            <h2 className="mt-4 font-display text-xl font-black">Thanks for reporting this</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Your report has been sent to the Jua team.
            </p>
            <Button className="mt-6 w-full" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="flex items-center justify-between gap-3 p-5 pb-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-pink-soft">
                  <Flag size={20} className="text-pink" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-black leading-tight">Report an issue</h2>
                  <p className="text-xs text-muted-foreground">
                    We’ll include the page you’re on with your report.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X />
              </Button>
            </div>
            <div className="space-y-4 px-5 pb-2">
              <fieldset>
                <legend className="text-sm font-extrabold">What kind of issue is it?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ISSUE_CATEGORY_IDS.map((id) => {
                    const Icon = CATEGORY_ICONS[id];
                    const selected = category === id;
                    return (
                      <label
                        key={id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-extrabold ring-primary transition-colors has-[:focus-visible]:ring-2 ${
                          selected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <input
                          type="radio"
                          name="issue-category"
                          value={id}
                          checked={selected}
                          onChange={() => setCategory(id)}
                          required
                          className="sr-only"
                        />
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {ISSUE_CATEGORY_LABELS[id]}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <label className="block" htmlFor={descriptionId}>
                <span className="text-sm font-extrabold">What happened?</span>
                <textarea
                  id={descriptionId}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What you were doing, what you expected, and what happened instead…"
                  rows={5}
                  maxLength={ISSUE_DESCRIPTION_MAX}
                  required
                  className="mt-2 block w-full resize-none rounded-2xl bg-muted px-4 py-3 text-base font-medium outline-none ring-primary focus:ring-2"
                />
              </label>
              {error && (
                <p role="alert" className="text-sm font-bold text-pink">
                  {error}
                </p>
              )}
            </div>
            <div className="sticky bottom-0 mt-2 border-t border-border bg-card p-5 pt-4">
              <Button type="submit" className="w-full" disabled={!canSubmit || submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    <Send size={17} /> Send report
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
