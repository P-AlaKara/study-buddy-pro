// Exam-taking interface (wireframes 5–7). One question at a time, a question
// navigator, autosave, flagging, flashcard saving, and submit. Correct answers
// are never sent to the client here — exam mode reveals them only after submit.
// Below `lg` the same state drives a native-style layout (CompactExam): an app
// bar with the timer, question counter + arrows, and bottom sheets for the
// navigator and for saving to flashcards.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers3,
  Loader2,
  Plus,
  Timer,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { logProblem } from "@/lib/log-problem";
import { BottomSheet } from "@/components/bottom-sheet";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import { Bar, Chip, ExamMobileHeader, MobileActionBar } from "./ui";
import {
  addExamQuestionToDeck,
  listExamDecks,
  saveAnswer,
  setAttemptPosition,
  startOrResumeAttempt,
  submitAttempt,
  toggleFlag,
  type ExamDeck,
} from "./exam-generator.functions";
import type { AttemptPayload, TakingQuestion } from "./types";
import { userMessage } from "@/lib/errors/classify";
import { handleError } from "@/lib/notify";
import { announceReward } from "@/features/gamification/announce";

interface LocalAnswer {
  selectedOption: string | null;
  responseText: string | null;
  flagged: boolean;
}

const TYPE_LABEL: Record<string, string> = {
  mcq: "MCQ",
  short: "Short answer",
  long: "Long answer",
};

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function ExamPlayer({ examId, onSubmitted }: { examId: string; onSubmitted: () => void }) {
  const [payload, setPayload] = useState<AttemptPayload | null>(null);
  const [loadError, setLoadError] = useState("");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LocalAnswer>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const compact = useCompactLayout();
  const textTimer = useRef<number | null>(null);
  // A typed answer waiting out its autosave delay. It is sent straight away
  // when the student moves on, submits, leaves the exam or switches apps, so
  // the last few words are never lost.
  const pendingText = useRef<{ questionId: string; value: string } | null>(null);
  const indexRef = useRef(index);
  indexRef.current = index;

  useEffect(() => {
    let active = true;
    startOrResumeAttempt({ data: { examId } })
      .then((data) => {
        if (!active) return;
        if (data.status === "submitted") {
          onSubmitted();
          return;
        }
        setPayload(data);
        setIndex(Math.min(data.currentIndex, Math.max(0, data.questions.length - 1)));
        const map: Record<string, LocalAnswer> = {};
        for (const a of data.answers) {
          map[a.questionId] = {
            selectedOption: a.selectedOption,
            responseText: a.responseText,
            flagged: a.flagged,
          };
        }
        setAnswers(map);
        setSaved(new Set(data.savedQuestionIds));
      })
      .catch((err) => {
        logProblem("Start/resume attempt", err);
        if (active) setLoadError(userMessage(err, "This exam could not be opened."));
      });
    return () => {
      active = false;
    };
  }, [examId, onSubmitted]);

  // Elapsed session timer (cosmetic; self-paced, no limit).
  useEffect(() => {
    const t = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  const questions = payload?.questions ?? [];
  const current = questions[index];

  const persist = useCallback(
    async (
      questionId: string,
      patch: { selectedOption?: string | null; responseText?: string | null },
      newIndex: number,
    ) => {
      setSaveState("saving");
      try {
        await saveAnswer({ data: { examId, questionId, ...patch, index: newIndex } });
        setSaveState("saved");
      } catch (err) {
        setSaveState("idle");
        // The answer is still on screen; offer to send it again.
        handleError(err, {
          scope: "Exam player: save answer",
          fallback: "Your answer wasn't saved. Please try again.",
          retry: () => void persistRef.current?.(questionId, patch, newIndex),
        });
      }
    },
    [examId],
  );
  const persistRef = useRef(persist);
  persistRef.current = persist;

  const flushText = useCallback(async (atIndex?: number) => {
    if (textTimer.current) {
      window.clearTimeout(textTimer.current);
      textTimer.current = null;
    }
    const pending = pendingText.current;
    if (!pending) return;
    pendingText.current = null;
    await persistRef.current(
      pending.questionId,
      { responseText: pending.value },
      atIndex ?? indexRef.current,
    );
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushText();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flushText();
    };
  }, [flushText]);

  const chooseOption = (optionId: string) => {
    if (!current) return;
    setAnswers((cur) => ({
      ...cur,
      [current.id]: { ...answer(cur, current.id), selectedOption: optionId },
    }));
    void persist(current.id, { selectedOption: optionId }, index);
  };

  const changeText = (value: string) => {
    if (!current) return;
    setAnswers((cur) => ({
      ...cur,
      [current.id]: { ...answer(cur, current.id), responseText: value },
    }));
    setSaveState("saving");
    pendingText.current = { questionId: current.id, value };
    if (textTimer.current) window.clearTimeout(textTimer.current);
    textTimer.current = window.setTimeout(() => void flushText(), 800);
  };

  const flag = async () => {
    if (!current) return;
    const next = !answer(answers, current.id).flagged;
    setAnswers((cur) => ({ ...cur, [current.id]: { ...answer(cur, current.id), flagged: next } }));
    const questionId = current.id;
    try {
      await toggleFlag({ data: { examId, questionId, flagged: next } });
    } catch (err) {
      setAnswers((cur) => ({
        ...cur,
        [questionId]: { ...answer(cur, questionId), flagged: !next },
      }));
      handleError(err, {
        scope: "Exam player: toggle flag",
        fallback: "We couldn't update the flag on this question.",
      });
    }
  };

  const goto = (next: number) => {
    const clamped = Math.max(0, Math.min(questions.length - 1, next));
    void flushText(clamped);
    setIndex(clamped);
    setSaveState("idle");
    void setAttemptPosition({ data: { examId, index: clamped } }).catch(() => undefined);
  };

  const submit = async () => {
    if (
      !window.confirm("Submit this exam? You’ll see your results and can then review every answer.")
    )
      return;
    await sendSubmission();
  };

  // Separate from submit() so "Try again" doesn't ask for confirmation twice.
  const sendSubmission = async () => {
    setSubmitting(true);
    try {
      await flushText();
      const result = await submitAttempt({ data: { examId } });
      announceReward(result.reward);
      onSubmitted();
    } catch (err) {
      setSubmitting(false);
      handleError(err, {
        scope: "Exam player: submit attempt",
        fallback: "Your exam couldn't be submitted. Your answers are saved — please try again.",
        retry: () => void sendSubmission(),
      });
    }
  };

  if (loadError) {
    return (
      <>
        <ExamMobileHeader />
        <div className="clay-card bg-pink-soft p-6 text-sm font-semibold text-[color:var(--case-pink-ink)]">
          {loadError}
        </div>
      </>
    );
  }
  if (!payload || !current) {
    return (
      <>
        <ExamMobileHeader />
        <div className="grid min-h-60 place-items-center">
          <Loader2 className="size-7 animate-spin text-blue" />
        </div>
      </>
    );
  }

  const a = answer(answers, current.id);
  const answeredCount = questions.filter((q) => {
    const ans = answers[q.id];
    return ans && (ans.selectedOption || (ans.responseText && ans.responseText.trim()));
  }).length;
  const progressPercent = (answeredCount / questions.length) * 100;

  if (compact) {
    return (
      <CompactExam
        examId={examId}
        current={current}
        questions={questions}
        index={index}
        answers={answers}
        saved={saved}
        saveState={saveState}
        elapsed={elapsed}
        submitting={submitting}
        answeredCount={answeredCount}
        onChoose={chooseOption}
        onText={changeText}
        onFlag={() => void flag()}
        onGoto={goto}
        onSubmit={() => void submit()}
        onSaved={(questionId) => setSaved((cur) => new Set(cur).add(questionId))}
      />
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Chip tone="blue">
            {current.topic.toUpperCase()} · {TYPE_LABEL[current.type]}
          </Chip>
          <h2 className="mt-2 font-display text-2xl font-black">
            Question {index + 1}{" "}
            <span className="text-base text-muted-foreground">/ {questions.length}</span>
          </h2>
        </div>
        <Chip tone="lavender">⏱ {formatElapsed(elapsed)}</Chip>
      </div>
      <Bar percent={progressPercent} />

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_230px]">
        {/* Question body */}
        <div className="clay-card bg-card p-5 md:p-6">
          <h3 className="whitespace-pre-line font-display text-lg font-black leading-relaxed">
            {current.questionText}
          </h3>

          {current.type === "mcq" && current.options && (
            <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Answer options">
              {current.options.map((opt) => {
                const selected = a.selectedOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseOption(opt.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left text-sm transition-colors ${
                      selected ? "bg-blue-soft ring-2 ring-blue" : "bg-muted/50 hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black ${
                        selected
                          ? "border-blue bg-blue text-foreground"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {opt.id}
                    </span>
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>
          )}

          {current.type === "short" && (
            <input
              value={a.responseText ?? ""}
              onChange={(e) => changeText(e.target.value)}
              placeholder="Type your answer…"
              className="mt-4 w-full rounded-2xl border border-border bg-background p-3.5 text-sm soft-inset focus:outline-none focus:ring-2 focus:ring-blue"
            />
          )}

          {current.type === "long" && (
            <textarea
              value={a.responseText ?? ""}
              onChange={(e) => changeText(e.target.value)}
              placeholder="Write a structured answer…"
              rows={8}
              className="mt-4 w-full resize-y rounded-2xl border border-border bg-background p-3.5 text-sm leading-relaxed soft-inset focus:outline-none focus:ring-2 focus:ring-blue"
            />
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {current.sourceRef || current.sourceDocument
                ? `Source: ${current.sourceRef || current.sourceDocument}`
                : ""}
            </span>
            {saveState === "saving" ? (
              <Chip tone="neutral">
                <Loader2 className="size-3 animate-spin" /> Saving…
              </Chip>
            ) : a.selectedOption || a.responseText ? (
              <Chip tone="mint">
                <Check className="size-3" /> Answer saved
              </Chip>
            ) : null}
          </div>
        </div>

        {/* Navigator */}
        <aside className="clay-card h-max bg-card p-4">
          <h3 className="font-display font-black">Question navigator</h3>
          <p className="text-xs text-muted-foreground">{saved.size} saved to flashcards</p>
          <div className="mt-3 grid grid-cols-6 gap-1.5 lg:grid-cols-5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => goto(i)}
                aria-label={`Go to question ${i + 1}`}
                aria-current={i === index}
                className={`relative grid h-7 place-items-center rounded-lg text-[10px] font-black ${dotClass(
                  i === index,
                  Boolean(answers[q.id]?.selectedOption || answers[q.id]?.responseText?.trim()),
                  saved.has(q.id),
                )} ${answers[q.id]?.flagged ? "ring-2 ring-pink" : ""}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-yellow-soft p-3 text-[11px] leading-relaxed text-[color:var(--case-yellow-ink)]">
            💡 Your choices autosave. Correct answers are revealed after you submit.
          </div>
          <Button
            variant="blue"
            className="mt-3 w-full"
            disabled={submitting}
            onClick={() => void submit()}
          >
            {submitting ? <Loader2 className="animate-spin" /> : null} Submit exam
          </Button>
        </aside>
      </div>

      {/* Footer controls */}
      <div className="mt-5 flex items-center justify-between gap-2">
        <Button variant="ghost" disabled={index === 0} onClick={() => goto(index - 1)}>
          <ArrowLeft /> Previous
        </Button>
        <div className="flex gap-2">
          <Button variant={a.flagged ? "pink" : "secondary"} onClick={() => void flag()}>
            <Flag /> {a.flagged ? "Flagged" : "Flag"}
          </Button>
          <Button variant="yellow" onClick={() => setSheetOpen(true)}>
            <BookmarkPlus /> {saved.has(current.id) ? "Saved" : "Add to flashcards"}
          </Button>
          {index < questions.length - 1 ? (
            <Button variant="blue" onClick={() => goto(index + 1)}>
              Next <ArrowRight />
            </Button>
          ) : (
            <Button variant="blue" disabled={submitting} onClick={() => void submit()}>
              Finish <ArrowRight />
            </Button>
          )}
        </div>
      </div>

      {sheetOpen && (
        <FlashcardSaveSheet
          examId={examId}
          question={current}
          alreadySaved={saved.has(current.id)}
          onClose={() => setSheetOpen(false)}
          onSaved={(questionId) => setSaved((cur) => new Set(cur).add(questionId))}
        />
      )}
    </div>
  );
}

function answer(map: Record<string, LocalAnswer>, id: string): LocalAnswer {
  return map[id] ?? { selectedOption: null, responseText: null, flagged: false };
}

function dotClass(isCurrent: boolean, isAnswered: boolean, isSaved: boolean): string {
  if (isCurrent) return "bg-blue text-foreground";
  if (isSaved) return "bg-yellow text-[color:var(--case-yellow-ink)]";
  if (isAnswered) return "bg-mint text-foreground";
  return "bg-muted text-muted-foreground";
}

// ---------------------------------------------------------------------------
// Phones and tablets (below lg)
// ---------------------------------------------------------------------------
const INPUT_CLASS =
  "w-full rounded-2xl border border-border bg-background p-4 text-base leading-relaxed soft-inset scroll-mt-24 scroll-mb-6 focus:outline-none focus:ring-2 focus:ring-blue";

function isAnswered(ans: LocalAnswer | undefined): boolean {
  return Boolean(ans && (ans.selectedOption || ans.responseText?.trim()));
}

function CompactExam({
  examId,
  current,
  questions,
  index,
  answers,
  saved,
  saveState,
  elapsed,
  submitting,
  answeredCount,
  onChoose,
  onText,
  onFlag,
  onGoto,
  onSubmit,
  onSaved,
}: {
  examId: string;
  current: TakingQuestion;
  questions: TakingQuestion[];
  index: number;
  answers: Record<string, LocalAnswer>;
  saved: Set<string>;
  saveState: "idle" | "saving" | "saved";
  elapsed: number;
  submitting: boolean;
  answeredCount: number;
  onChoose: (optionId: string) => void;
  onText: (value: string) => void;
  onFlag: () => void;
  onGoto: (index: number) => void;
  onSubmit: () => void;
  onSaved: (questionId: string) => void;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const a = answer(answers, current.id);
  const total = questions.length;
  const isLast = index === total - 1;
  const isSaved = saved.has(current.id);

  // Each question starts at the top of the page.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
  }, [index]);

  return (
    <div>
      <ExamMobileHeader
        title={null}
        backLabel="Leave the exam (your answers are saved)"
        end={
          <span className="exam-timer">
            <Timer className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Time in this session </span>
            {formatElapsed(elapsed)}
          </span>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="exam-counter"
          aria-haspopup="dialog"
          aria-label={`Question ${index + 1} of ${total}. Open the question list`}
          onClick={() => setNavOpen(true)}
        >
          <span className="font-display text-[clamp(1.15rem,5.8vw,1.5rem)] font-black">
            Question {index + 1}
          </span>
          <span className="text-sm font-bold text-muted-foreground min-[360px]:text-base">
            / {total}
          </span>
          <ChevronDown
            className="size-4 shrink-0 self-center text-muted-foreground"
            aria-hidden="true"
          />
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            className="exam-icon-button"
            aria-label="Previous question"
            disabled={index === 0}
            onClick={() => onGoto(index - 1)}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="exam-icon-button"
            data-tone="yellow"
            aria-label="Next question"
            disabled={isLast}
            onClick={() => onGoto(index + 1)}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mt-2.5">
        <Bar
          percent={((index + 1) / total) * 100}
          tone="yellow"
          label={`Question ${index + 1} of ${total}`}
        />
      </div>

      <div className="mt-5">
        <Chip tone="blue">
          {current.topic} · {TYPE_LABEL[current.type]}
        </Chip>
        <h2 className="mt-3 whitespace-pre-line font-display text-xl font-black leading-snug">
          {current.questionText}
        </h2>

        {current.type === "mcq" && current.options && (
          <div className="mt-5 space-y-3" role="radiogroup" aria-label="Answer options">
            {current.options.map((opt) => {
              const selected = a.selectedOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChoose(opt.id)}
                  className={`exam-tap flex min-h-14 w-full items-center gap-3.5 rounded-2xl p-4 text-left text-base leading-snug ${
                    selected ? "bg-blue-soft ring-2 ring-blue" : "clay-card bg-card"
                  }`}
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-black ${
                      selected
                        ? "border-blue bg-blue text-foreground"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {opt.id}
                  </span>
                  <span className="min-w-0 break-words">{opt.text}</span>
                </button>
              );
            })}
          </div>
        )}

        {current.type !== "mcq" && (
          <textarea
            value={a.responseText ?? ""}
            onChange={(e) => onText(e.target.value)}
            aria-label="Your answer"
            placeholder={
              current.type === "long" ? "Write a structured answer…" : "Type your answer…"
            }
            rows={current.type === "long" ? 10 : 4}
            className={`mt-5 resize-y ${INPUT_CLASS}`}
          />
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-words text-xs text-muted-foreground">
            {current.sourceRef || current.sourceDocument
              ? `Source: ${current.sourceRef || current.sourceDocument}`
              : ""}
          </span>
          {saveState === "saving" ? (
            <Chip tone="neutral">
              <Loader2 className="size-3 animate-spin" /> Saving…
            </Chip>
          ) : isAnswered(a) ? (
            <Chip tone="mint">
              <Check className="size-3" /> Answer saved
            </Chip>
          ) : null}
        </div>

        {isLast && (
          <div className="clay-card mt-6 flex items-center gap-3 bg-mint-soft p-4 max-[359px]:flex-col max-[359px]:items-stretch">
            <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
              That’s the last question. {answeredCount} of {total} answered.
            </p>
            <Button variant="blue" className="shrink-0" onClick={() => setNavOpen(true)}>
              Review &amp; submit
            </Button>
          </div>
        )}
      </div>

      <MobileActionBar>
        <Button
          variant={a.flagged ? "pink" : "lavender"}
          className="flex-1 px-3 text-[15px]"
          aria-pressed={a.flagged}
          onClick={onFlag}
        >
          <Flag className={a.flagged ? "fill-current" : undefined} />
          {a.flagged ? "Flagged" : "Flag"}
        </Button>
        <Button
          variant="yellow"
          className="flex-[1.6] px-3 text-[15px]"
          onClick={() => setDeckOpen(true)}
        >
          {isSaved ? <BookmarkCheck /> : <BookmarkPlus />}
          {isSaved ? "Saved to flashcards" : "Add to flashcards"}
        </Button>
      </MobileActionBar>

      <NavigatorSheet
        open={navOpen}
        onOpenChange={setNavOpen}
        questions={questions}
        index={index}
        answers={answers}
        saved={saved}
        answeredCount={answeredCount}
        submitting={submitting}
        onGoto={(i) => {
          onGoto(i);
          setNavOpen(false);
        }}
        onSubmit={onSubmit}
      />
      <BottomSheet
        open={deckOpen}
        onOpenChange={setDeckOpen}
        title="Add to flashcards"
        icon={
          <span className="grid size-9 place-items-center rounded-xl bg-yellow">
            <BookmarkPlus className="size-[18px]" aria-hidden="true" />
          </span>
        }
        description="Keep this question for spaced review in your flashcards."
      >
        <DeckForm
          examId={examId}
          question={current}
          alreadySaved={isSaved}
          onCancel={() => setDeckOpen(false)}
          onDone={(result) => {
            setDeckOpen(false);
            onSaved(current.id);
            toast.success(
              result.alreadySaved
                ? `Already in “${result.deckTitle}”`
                : `Saved to “${result.deckTitle}”`,
            );
          }}
        />
      </BottomSheet>
    </div>
  );
}

/** Every question as a 44px tile, with answered / saved / flagged states and
 * the Submit exam action. */
function NavigatorSheet({
  open,
  onOpenChange,
  questions,
  index,
  answers,
  saved,
  answeredCount,
  submitting,
  onGoto,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: TakingQuestion[];
  index: number;
  answers: Record<string, LocalAnswer>;
  saved: Set<string>;
  answeredCount: number;
  submitting: boolean;
  onGoto: (index: number) => void;
  onSubmit: () => void;
}) {
  const flaggedCount = questions.filter((q) => answers[q.id]?.flagged).length;
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Questions"
      description={`${answeredCount} of ${questions.length} answered · ${saved.size} saved to flashcards${
        flaggedCount ? ` · ${flaggedCount} flagged` : ""
      }`}
    >
      <ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs font-bold text-ink-soft">
        <LegendItem className="bg-blue">Current</LegendItem>
        <LegendItem className="bg-mint">Answered</LegendItem>
        <LegendItem className="bg-yellow">Saved</LegendItem>
        <LegendItem className="bg-card ring-2 ring-pink">Flagged</LegendItem>
      </ul>
      <div
        className="mt-4 grid gap-2"
        style={{ gridTemplateColumns: "repeat(auto-fill, minmax(2.75rem, 1fr))" }}
      >
        {questions.map((q, i) => {
          const ans = answers[q.id];
          const states = [
            isAnswered(ans) ? "answered" : "not answered",
            saved.has(q.id) ? "saved to flashcards" : "",
            ans?.flagged ? "flagged" : "",
          ].filter(Boolean);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onGoto(i)}
              aria-label={`Question ${i + 1}, ${states.join(", ")}`}
              aria-current={i === index ? "step" : undefined}
              className={`exam-tap grid h-11 place-items-center rounded-xl text-sm font-black ${dotClass(
                i === index,
                isAnswered(ans),
                saved.has(q.id),
              )} ${ans?.flagged ? "ring-2 ring-pink ring-offset-2 ring-offset-card" : ""}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="mt-5 rounded-2xl bg-yellow-soft p-3.5 text-xs leading-relaxed text-[color:var(--case-yellow-ink)]">
        💡 Your answers save as you go. Correct answers are revealed after you submit.
      </div>
      <Button
        variant="blue"
        className="mt-4 h-12 w-full text-base"
        disabled={submitting}
        onClick={onSubmit}
      >
        {submitting ? <Loader2 className="animate-spin" /> : null} Submit exam
      </Button>
    </BottomSheet>
  );
}

function LegendItem({ className, children }: { className: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`size-3 rounded-[5px] ${className}`} aria-hidden="true" />
      {children}
    </li>
  );
}

/** Body of the "Add to flashcards" sheet: an existing deck (native picker) or
 * a new one. It mounts each time the sheet opens, so the deck list is fresh. */
function DeckForm({
  examId,
  question,
  alreadySaved,
  onCancel,
  onDone,
}: {
  examId: string;
  question: TakingQuestion;
  alreadySaved: boolean;
  onCancel: () => void;
  onDone: (result: { deckTitle: string; alreadySaved: boolean }) => void;
}) {
  const [decks, setDecks] = useState<ExamDeck[] | null>(null);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [deckId, setDeckId] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listExamDecks()
      .then((d) => {
        if (!active) return;
        setDecks(d);
        const first = d[0];
        if (first) setDeckId(first.id);
        else setMode("new");
      })
      .catch((err) => {
        logProblem("List exam decks", err);
        if (!active) return;
        setDecks([]);
        setMode("new");
      });
    return () => {
      active = false;
    };
  }, []);

  const hasDecks = (decks?.length ?? 0) > 0;
  const valid = mode === "existing" ? Boolean(deckId) : newName.trim().length >= 2;

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await addExamQuestionToDeck({
        data: {
          examId,
          questionId: question.id,
          ...(mode === "existing" ? { deckId } : { newDeckName: newName.trim() }),
        },
      });
      onDone(result);
    } catch (err) {
      logProblem("Add question to deck", err);
      setError(userMessage(err, "The question could not be saved."));
      setBusy(false);
    }
  };

  return (
    <form
      className="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {alreadySaved && (
        <p className="mb-3 rounded-xl bg-mint-soft p-3 text-xs font-semibold leading-relaxed text-[color:var(--case-mint-ink)]">
          This question is already in one of your decks. Choose another deck to add it there too.
        </p>
      )}

      <div role="radiogroup" aria-label="Where to save it" className="space-y-3">
        <DeckChoice
          label="Add to an existing deck"
          selected={mode === "existing"}
          disabled={!hasDecks}
          onSelect={() => setMode("existing")}
        >
          {decks === null ? (
            <div className="flex h-12 items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading your decks…
            </div>
          ) : hasDecks ? (
            <div className="relative">
              <select
                aria-label="Deck"
                value={deckId}
                onFocus={() => setMode("existing")}
                onChange={(e) => {
                  setDeckId(e.target.value);
                  setMode("existing");
                }}
                className={`h-12 appearance-none py-0 pr-10 ${INPUT_CLASS}`}
              >
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.title} ({deck.cardCount})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">You don’t have any decks yet.</p>
          )}
        </DeckChoice>

        <DeckChoice
          label="Create a new deck"
          selected={mode === "new"}
          onSelect={() => setMode("new")}
        >
          <input
            aria-label="New deck name"
            value={newName}
            maxLength={80}
            onFocus={() => setMode("new")}
            onChange={(e) => {
              setNewName(e.target.value);
              setMode("new");
            }}
            placeholder="Name your new deck"
            enterKeyHint="done"
            className={`h-12 py-0 ${INPUT_CLASS}`}
          />
        </DeckChoice>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[color:var(--case-pink-ink)]">
          {error}
        </p>
      )}

      <Button
        type="submit"
        variant="blue"
        className="mt-5 h-12 w-full text-base"
        disabled={!valid || busy}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Plus />}
        {busy ? "Adding…" : "Add to deck"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="mt-1.5 h-12 w-full text-base"
        onClick={onCancel}
      >
        Cancel
      </Button>
    </form>
  );
}

function DeckChoice({
  label,
  selected,
  disabled = false,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl p-3.5 transition-colors ${
        selected ? "bg-blue-soft ring-2 ring-blue" : "bg-muted/50"
      }`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={disabled}
        onClick={onSelect}
        className="exam-tap -m-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center gap-3 rounded-xl p-1 text-left text-[15px] font-extrabold disabled:opacity-50"
      >
        <span
          className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${
            selected ? "border-blue bg-blue" : "border-border bg-card"
          }`}
          aria-hidden="true"
        >
          {selected && <span className="size-2 rounded-full bg-card" />}
        </span>
        {label === "Create a new deck" ? (
          <Plus className="size-4 text-blue" aria-hidden="true" />
        ) : (
          <Layers3 className="size-4 text-[color:var(--case-yellow-ink)]" aria-hidden="true" />
        )}
        {label}
      </button>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Flashcard save sheet (wireframes 6–7)
// ---------------------------------------------------------------------------
const DECK_SWATCHES = ["#ffe58a", "#ffb2c9", "#9bdbf6", "#bef0d6", "#d2b8fc"];

function FlashcardSaveSheet({
  examId,
  question,
  alreadySaved,
  onClose,
  onSaved,
}: {
  examId: string;
  question: TakingQuestion;
  alreadySaved: boolean;
  onClose: () => void;
  onSaved: (questionId: string) => void;
}) {
  const [decks, setDecks] = useState<ExamDeck[] | null>(null);
  const [mode, setMode] = useState<"pick" | "create">("pick");
  const [newName, setNewName] = useState("");
  const [swatch, setSwatch] = useState(DECK_SWATCHES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    listExamDecks()
      .then((d) => {
        setDecks(d);
        if (d.length === 0) setMode("create");
      })
      .catch((err) => {
        logProblem("List exam decks", err);
        setDecks([]);
        setMode("create");
      });
  }, []);

  const save = async (opts: { deckId?: string; newDeckName?: string }) => {
    setBusy(true);
    setError("");
    try {
      await addExamQuestionToDeck({ data: { examId, questionId: question.id, ...opts } });
      onSaved(question.id);
      setDone(true);
      window.setTimeout(onClose, 850);
    } catch (err) {
      logProblem("Add question to deck", err);
      setError(userMessage(err, "The question could not be saved."));
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Save to flashcards"
        className="clay-card mobile-sheet max-h-[85dvh] w-full overflow-y-auto rounded-t-[28px] bg-card p-6 sm:max-w-md sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-[color:var(--case-yellow-ink)]">
              Study this again later
            </p>
            <h2 className="mt-1 font-display text-xl font-black">
              {mode === "create" ? "Create a deck" : "Save to flashcards"}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full hover:bg-muted"
          >
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="py-8 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-mint text-2xl">
              <Check className="text-[color:var(--case-mint-ink)]" />
            </span>
            <p className="mt-3 font-display font-black">Saved to flashcards</p>
          </div>
        ) : (
          <>
            {alreadySaved && mode === "pick" && (
              <p className="mt-2 rounded-xl bg-mint-soft p-2.5 text-xs font-semibold text-[color:var(--case-mint-ink)]">
                You’ve already saved this question to a deck — saving again adds it to another deck.
              </p>
            )}

            {mode === "pick" ? (
              <>
                <p className="mt-2 text-sm text-ink-soft">
                  Choose an existing deck or make a new one.
                </p>
                <div className="mt-3 space-y-2">
                  {decks === null ? (
                    <div className="grid h-20 place-items-center">
                      <Loader2 className="size-5 animate-spin text-blue" />
                    </div>
                  ) : (
                    decks.map((deck) => (
                      <button
                        key={deck.id}
                        disabled={busy}
                        onClick={() => void save({ deckId: deck.id })}
                        className="flex w-full items-center gap-3 rounded-2xl bg-muted/50 p-3 text-left hover:bg-muted"
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-yellow text-lg">
                          <Layers3 size={18} className="text-[color:var(--case-yellow-ink)]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{deck.title}</span>
                          <span className="text-xs text-muted-foreground">
                            {deck.cardCount} flashcards
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
                <button
                  onClick={() => setMode("create")}
                  className="mt-3 flex w-full items-center justify-between rounded-2xl border border-dashed border-blue/50 p-3 text-sm font-extrabold text-blue"
                >
                  <span className="flex items-center gap-2">
                    <Plus size={16} /> Create a new deck
                  </span>
                  <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-ink-soft">
                  Keep related questions together for spaced review.
                </p>
                <label className="mt-4 block text-sm font-extrabold">Deck name</label>
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Heart failure — exam review"
                  className="mt-2 w-full rounded-2xl border border-border bg-background p-3 text-sm soft-inset focus:outline-none focus:ring-2 focus:ring-blue"
                />
                <p className="mt-4 text-sm font-extrabold">Choose a colour</p>
                <div className="mt-2 flex gap-3">
                  {DECK_SWATCHES.map((c) => (
                    <button
                      key={c}
                      aria-label={`Colour ${c}`}
                      onClick={() => setSwatch(c)}
                      className={`size-8 rounded-full ${swatch === c ? "ring-2 ring-foreground ring-offset-2" : ""}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <div className="mt-4 rounded-2xl bg-yellow-soft p-3 text-xs text-[color:var(--case-yellow-ink)]">
                  🗂️ The card stores the question + answer. The answer stays hidden until you submit
                  the exam.
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  {(decks?.length ?? 0) > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setMode("pick")}>
                      Back
                    </Button>
                  )}
                  <Button
                    variant="yellow"
                    size="sm"
                    disabled={busy || newName.trim().length < 2}
                    onClick={() => void save({ newDeckName: newName.trim() })}
                  >
                    {busy ? <Loader2 className="animate-spin" /> : null} Create &amp; save
                  </Button>
                </div>
              </>
            )}

            {error && (
              <p className="mt-3 text-sm font-semibold text-[color:var(--case-pink-ink)]">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
