// Screen 6: examiner viva led by Dr. Ambrose. Guided attempts answer
// structured questions; AI attempts answer in their own words and may get one
// neutral follow-up probe. Exam and Practice modes never reveal answers here.
import { useEffect, useId, useState } from "react";
import { ArrowRight, Check, CircleCheck, ClipboardCheck, LoaderCircle, Send } from "lucide-react";
import { DrAmbrose, type AmbroseExpression } from "@/features/case-challenge/components/dr-ambrose";
import { Textarea } from "@/components/ui/textarea";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import type { ExaminerAnswer } from "../engine.js";
import {
  examinerQuestionMarks,
  type ExaminerQuestion,
  type OsceInteractionFormat,
  type OsceMode,
  type OsceStationType,
} from "../schema.js";
import { OsceTourButton, useOsceTourPage } from "../tour/osce-tour.js";
import { BarButton, LiveStation, LiveTopRow } from "./compact-chrome.js";
import { FinishButton, StationHeader, StationTimer } from "./station-chrome.js";

const MAX_ANSWER = 1200;

export interface VivaTextAnswer {
  questionId: string;
  answer: string;
  followUpPrompt: string | null;
  followUpAnswer: string | null;
  allowFollowUp: boolean;
}

export function ExaminerViva({
  stationTitle,
  stationType,
  mode,
  format,
  questions,
  answers,
  answerStyle,
  vivaSecondsRemaining,
  pending,
  error,
  onAnswerOptions,
  onAnswerText,
  onFinishEarly,
}: {
  stationTitle: string;
  stationType: OsceStationType;
  mode: OsceMode;
  format: OsceInteractionFormat;
  questions: ExaminerQuestion[];
  answers: ExaminerAnswer[];
  answerStyle: "options" | "text";
  vivaSecondsRemaining: number;
  pending: boolean;
  error: string | null;
  onAnswerOptions: (questionId: string, optionIds: string[]) => void;
  /** Resolves with a follow-up probe when the examiner asks one, otherwise null. */
  onAnswerText: (answer: VivaTextAnswer) => Promise<string | null>;
  onFinishEarly: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(answers.length);
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [useOptions, setUseOptions] = useState(answerStyle === "options");
  const compact = useCompactLayout();
  const formId = useId();

  const reviewingIndex = mode === "learn" && acknowledged < answers.length ? acknowledged : null;
  const index = reviewingIndex ?? answers.length;
  const question = questions[index];
  const review = reviewingIndex !== null ? answers[reviewingIndex] : null;
  useOsceTourPage({
    page: "viva",
    stationType,
    format,
    mode,
    answerStyle: useOptions ? "options" : "text",
  });

  useEffect(() => {
    setSelected([]);
    setDraft("");
    setFollowUp(null);
    setFollowUpDraft("");
    setUseOptions(answerStyle === "options");
  }, [question?.id, answerStyle]);

  useEffect(() => {
    if (mode !== "learn") setAcknowledged(answers.length);
  }, [answers.length, mode]);

  if (!question) return null;

  const expression: AmbroseExpression = pending
    ? "writing"
    : review
      ? review.scorePercent >= 100
        ? "impressed"
        : "encouraging"
      : followUp
        ? "eyebrow_raised"
        : "thinking";
  const speech = review
    ? review.scorePercent >= 100
      ? "Well reasoned. Here's the teaching point."
      : "Here are the key points."
    : followUp
      ? followUp
      : index === 0
        ? "Thank you. I have three follow-up questions about your clinical reasoning."
        : mode === "learn"
          ? "Next question."
          : "Thank you. Next question.";

  function toggle(optionId: string) {
    if (question?.type === "single") {
      setSelected([optionId]);
      return;
    }
    setSelected((current) =>
      current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId],
    );
  }

  async function submitText() {
    if (!question || pending) return;
    if (followUp) {
      await onAnswerText({
        questionId: question.id,
        answer: draft.trim(),
        followUpPrompt: followUp,
        followUpAnswer: followUpDraft.trim() || null,
        allowFollowUp: false,
      });
      return;
    }
    const probe = await onAnswerText({
      questionId: question.id,
      answer: draft.trim(),
      followUpPrompt: null,
      followUpAnswer: null,
      allowFollowUp: vivaSecondsRemaining > 25 || mode === "learn",
    });
    if (probe) setFollowUp(probe);
  }

  const promptText = useOptions
    ? question.prompt
    : question.prompt.replace(/\s*(Select all that apply|Choose one)\.?$/i, "");

  if (compact) {
    return (
      <LiveStation
        label={`${stationTitle}: examiner viva`}
        top={
          <>
            <LiveTopRow
              timerTourId="viva-timer"
              extra={<OsceTourButton variant="icon" />}
              timer={
                <StationTimer
                  seconds={vivaSecondsRemaining}
                  label="Viva time"
                  relaxed={mode === "learn"}
                />
              }
            />
            <section
              data-osce-tour="viva-examiner"
              className="osce-live-patient osce-keyboard-hide bg-gradient-to-br from-yellow-soft to-lavender-soft"
            >
              <div className="flex items-center gap-3">
                <DrAmbrose
                  expression={expression}
                  accessory="clipboard"
                  className="w-16 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
                    Examiner takes over
                  </p>
                  <p className="font-display text-base font-black leading-tight">Dr. Ambrose</p>
                  <span className="mt-1 inline-flex rounded-full bg-card/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    Viva · within station time
                  </span>
                </div>
              </div>
              <div className="osce-live-bubble is-plain" aria-live="polite">
                <p className="text-sm font-bold leading-relaxed">{`“${speech}”`}</p>
              </div>
            </section>
          </>
        }
        bar={
          <>
            <BarButton tone="soft" onClick={onFinishEarly} disabled={pending}>
              <CircleCheck className="size-[1.1rem]" aria-hidden="true" /> Finish viva
            </BarButton>
            {review ? (
              <BarButton onClick={() => setAcknowledged((value) => value + 1)}>
                Continue <ArrowRight className="size-4" aria-hidden="true" />
              </BarButton>
            ) : useOptions ? (
              <BarButton
                disabled={!selected.length || pending}
                onClick={() => onAnswerOptions(question.id, selected)}
              >
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {pending ? "Saving" : "Submit answer"}
              </BarButton>
            ) : (
              <BarButton type="submit" form={formId} disabled={pending || !draft.trim()}>
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {pending ? "Considering…" : followUp ? "Submit both" : "Submit answer"}
              </BarButton>
            )}
          </>
        }
      >
        <section aria-labelledby="viva-question" className="pb-2">
          <div data-osce-tour="viva-progress">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                {`Question ${index + 1} of ${questions.length}`}
              </p>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-black uppercase tracking-wider">
                {useOptions
                  ? question.type === "single"
                    ? "Choose one"
                    : "Select all that apply"
                  : "Answer in your own words"}
              </span>
            </div>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {questions.map((entry, position) => (
                <span
                  key={entry.id}
                  className={`h-1.5 flex-1 rounded-full ${position < index ? "bg-mint" : position === index ? "bg-pink" : "bg-muted"}`}
                />
              ))}
            </div>
          </div>

          <div data-osce-tour="viva-question" className="mt-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lavender-soft">
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </span>
            <h1 id="viva-question" className="text-lg font-black leading-snug">
              {promptText}
            </h1>
          </div>

          <div data-osce-tour="viva-responses">
            {review ? (
              <LearnReview
                question={question}
                answer={review}
                onNext={() => setAcknowledged((value) => value + 1)}
                hideNext
              />
            ) : useOptions ? (
              <div
                className="mt-4 grid gap-2.5"
                role={question.type === "single" ? "radiogroup" : "group"}
                aria-label={question.prompt}
              >
                {question.options.map((option) => {
                  const active = selected.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role={question.type === "single" ? "radio" : "checkbox"}
                      aria-checked={active}
                      disabled={pending}
                      onClick={() => toggle(option.id)}
                      className={`flex min-h-12 items-start gap-3 rounded-[20px] border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink active:scale-[0.99] ${
                        active
                          ? "border-pink bg-pink-soft shadow-sm"
                          : "border-transparent bg-muted"
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid size-5 shrink-0 place-items-center ${question.type === "single" ? "rounded-full" : "rounded-md"} ${active ? "bg-pink text-white" : "bg-card shadow-inner"}`}
                        aria-hidden="true"
                      >
                        {active && <Check className="size-3.5" />}
                      </span>
                      <span className="text-sm font-bold leading-relaxed">{option.text}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                id={formId}
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitText();
                }}
              >
                <label className="sr-only" htmlFor="viva-answer">
                  Your answer
                </label>
                <Textarea
                  id="viva-answer"
                  value={draft}
                  maxLength={MAX_ANSWER}
                  disabled={pending || Boolean(followUp)}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={5}
                  placeholder="Answer as you would speak to the examiner…"
                  className="min-h-32 rounded-[20px] border-0 bg-muted/70 px-4 py-3 text-base font-semibold leading-relaxed focus-visible:ring-2 focus-visible:ring-pink"
                />
                <p className="text-right text-[11px] font-bold tabular-nums text-muted-foreground">
                  {`${draft.length}/${MAX_ANSWER}`}
                </p>
                {followUp && (
                  <div className="rounded-[20px] bg-lavender-soft p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                      Dr. Ambrose asks
                    </p>
                    <p className="mt-1 text-sm font-black">{followUp}</p>
                    <label className="sr-only" htmlFor="viva-follow-up">
                      Your follow-up answer
                    </label>
                    <Textarea
                      id="viva-follow-up"
                      value={followUpDraft}
                      maxLength={MAX_ANSWER}
                      disabled={pending}
                      onChange={(event) => setFollowUpDraft(event.target.value)}
                      rows={4}
                      placeholder="Your answer…"
                      className="mt-3 min-h-24 rounded-[16px] border-0 bg-card px-4 py-3 text-base font-semibold focus-visible:ring-2 focus-visible:ring-pink"
                    />
                  </div>
                )}
              </form>
            )}
          </div>

          {error && (
            <div
              className="mt-4 rounded-2xl bg-pink-soft p-3 text-sm font-bold text-rose-900"
              role="alert"
            >
              <p>{`${error} Your answer is still here — submit again to retry.`}</p>
              {!useOptions && (
                <button
                  type="button"
                  onClick={() => setUseOptions(true)}
                  className="mt-2 min-h-11 rounded-full bg-card px-4 text-xs font-black"
                >
                  Answer with structured options instead
                </button>
              )}
            </div>
          )}

          <p className="mt-5 border-t border-border/60 pt-3 text-xs font-bold text-muted-foreground">
            {mode === "learn"
              ? "Teaching points appear after each answer in Learn mode."
              : "Examiner rationale and marks appear in your debrief."}
          </p>
        </section>
      </LiveStation>
    );
  }

  return (
    <main className="osce-shell mx-auto max-w-6xl pb-8">
      <StationHeader
        mode={mode}
        type={stationType}
        title={stationTitle}
        stage="viva"
        format={format}
        tone={mode !== "learn" && vivaSecondsRemaining <= 20 ? "final" : "default"}
        timer={
          <StationTimer
            seconds={vivaSecondsRemaining}
            label="Viva time"
            relaxed={mode === "learn"}
          />
        }
        action={
          <FinishButton compact label="Finish viva" onClick={onFinishEarly} disabled={pending} />
        }
      />

      <div className="grid gap-4 md:grid-cols-[17rem_minmax(0,1fr)]">
        <aside
          data-osce-tour="viva-examiner"
          className="clay-card bg-gradient-to-b from-yellow-soft to-lavender-soft p-5 text-center"
        >
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
            Examiner takes over
          </p>
          <DrAmbrose
            expression={expression}
            accessory="clipboard"
            className="mx-auto mt-2 w-44 max-w-full"
          />
          <div
            className="osce-examiner-bubble mt-2 rounded-2xl bg-card p-3 text-sm font-bold leading-relaxed shadow-sm"
            aria-live="polite"
          >
            “{speech}”
          </div>
          <p className="mt-3 text-sm font-black">Dr. Ambrose</p>
          <span className="mt-2 inline-flex rounded-full bg-card/80 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
            Viva · within station time
          </span>
        </aside>

        <section className="clay-card bg-card p-5 md:p-7" aria-labelledby="viva-question">
          <div data-osce-tour="viva-progress">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                Question {index + 1} of {questions.length}
              </p>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-black uppercase tracking-wider">
                {useOptions
                  ? question.type === "single"
                    ? "Choose one"
                    : "Select all that apply"
                  : "Answer in your own words"}
              </span>
            </div>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {questions.map((entry, position) => (
                <span
                  key={entry.id}
                  className={`h-1.5 flex-1 rounded-full ${position < index ? "bg-mint" : position === index ? "bg-pink" : "bg-muted"}`}
                />
              ))}
            </div>
          </div>

          <div data-osce-tour="viva-question" className="mt-5 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lavender-soft">
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </span>
            <h1 id="viva-question" className="text-xl font-black leading-snug md:text-2xl">
              {useOptions
                ? question.prompt
                : question.prompt.replace(/\s*(Select all that apply|Choose one)\.?$/i, "")}
            </h1>
          </div>

          <div data-osce-tour="viva-responses">
            {review ? (
              <LearnReview
                question={question}
                answer={review}
                onNext={() => setAcknowledged((value) => value + 1)}
              />
            ) : useOptions ? (
              <>
                <div
                  className="mt-6 grid gap-3"
                  role={question.type === "single" ? "radiogroup" : "group"}
                  aria-label={question.prompt}
                >
                  {question.options.map((option) => {
                    const active = selected.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role={question.type === "single" ? "radio" : "checkbox"}
                        aria-checked={active}
                        disabled={pending}
                        onClick={() => toggle(option.id)}
                        className={`flex items-start gap-3 rounded-[20px] border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                          active
                            ? "border-pink bg-pink-soft shadow-sm"
                            : "border-transparent bg-muted hover:bg-lavender-soft"
                        }`}
                      >
                        <span
                          className={`mt-0.5 grid size-5 shrink-0 place-items-center ${question.type === "single" ? "rounded-full" : "rounded-md"} ${active ? "bg-pink text-white" : "bg-card shadow-inner"}`}
                          aria-hidden="true"
                        >
                          {active && <Check className="size-3.5" />}
                        </span>
                        <span className="font-bold leading-relaxed">{option.text}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={!selected.length || pending}
                  onClick={() => onAnswerOptions(question.id, selected)}
                  className="clay-button mt-6 inline-flex items-center gap-2 bg-pink px-6 py-3 font-black text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {pending ? "Saving answer" : "Submit answer"}
                  {pending ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                </button>
              </>
            ) : (
              <form
                className="mt-6 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitText();
                }}
              >
                <label className="sr-only" htmlFor="viva-answer">
                  Your answer
                </label>
                <Textarea
                  id="viva-answer"
                  value={draft}
                  maxLength={MAX_ANSWER}
                  disabled={pending || Boolean(followUp)}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={4}
                  placeholder="Answer as you would speak to the examiner…"
                  className="min-h-28 rounded-[20px] border-0 bg-muted/70 px-4 py-3 text-sm font-semibold leading-relaxed focus-visible:ring-2 focus-visible:ring-pink"
                />
                {followUp && (
                  <div className="rounded-[20px] bg-lavender-soft p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                      Dr. Ambrose asks
                    </p>
                    <p className="mt-1 text-sm font-black">{followUp}</p>
                    <label className="sr-only" htmlFor="viva-follow-up">
                      Your follow-up answer
                    </label>
                    <Textarea
                      id="viva-follow-up"
                      value={followUpDraft}
                      maxLength={MAX_ANSWER}
                      disabled={pending}
                      onChange={(event) => setFollowUpDraft(event.target.value)}
                      rows={3}
                      placeholder="Your answer…"
                      className="mt-3 min-h-20 rounded-[16px] border-0 bg-card px-4 py-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-pink"
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={pending || !draft.trim()}
                    className="clay-button inline-flex items-center gap-2 bg-pink px-6 py-3 font-black text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {pending
                      ? "Dr. Ambrose is considering…"
                      : followUp
                        ? "Submit both answers"
                        : "Submit answer"}
                    {pending ? (
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="size-4" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
                    {draft.length}/{MAX_ANSWER}
                  </span>
                </div>
              </form>
            )}
          </div>

          {error && (
            <div
              className="mt-4 rounded-2xl bg-pink-soft p-3 text-sm font-bold text-rose-900"
              role="alert"
            >
              <p>{error} Your answer is still here — submit again to retry.</p>
              {!useOptions && (
                <button
                  type="button"
                  onClick={() => setUseOptions(true)}
                  className="mt-2 rounded-full bg-card px-3 py-1.5 text-xs font-black"
                >
                  Answer with structured options instead
                </button>
              )}
            </div>
          )}

          <p className="mt-6 border-t border-border/60 pt-4 text-xs font-bold text-muted-foreground">
            {mode === "learn"
              ? "Teaching points appear after each answer in Learn mode."
              : "Examiner rationale and marks appear in your debrief."}
          </p>
        </section>
      </div>
    </main>
  );
}

function LearnReview({
  question,
  answer,
  onNext,
  hideNext = false,
}: {
  question: ExaminerQuestion;
  answer: ExaminerAnswer;
  onNext: () => void;
  /** Compact layout: Continue lives in the bottom bar. */
  hideNext?: boolean;
}) {
  const marks = examinerQuestionMarks(question);
  return (
    <div className="mt-6 space-y-3">
      <div
        className={`rounded-[20px] p-4 ${answer.scorePercent >= 100 ? "bg-mint-soft" : "bg-yellow-soft"}`}
      >
        <p className="text-xs font-black uppercase tracking-wider">
          {Math.round((answer.scorePercent / 100) * marks * 10) / 10} / {marks} marks
        </p>
        <p className="mt-2 text-sm font-semibold leading-relaxed">
          {answer.feedback ?? question.explanation}
        </p>
      </div>
      <div className="rounded-[20px] bg-muted p-4">
        <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
          Key points
        </p>
        <ul className="mt-2 space-y-1">
          {question.options
            .filter((option) => option.correct)
            .map((option) => (
              <li key={option.id} className="flex gap-2 text-sm font-bold text-emerald-800">
                <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {option.text}
              </li>
            ))}
        </ul>
        {answer.feedback && (
          <p className="mt-2 text-xs font-semibold text-muted-foreground">{question.explanation}</p>
        )}
      </div>
      {!hideNext && (
        <button
          type="button"
          onClick={onNext}
          className="clay-button inline-flex items-center gap-2 bg-pink px-6 py-3 font-black text-primary-foreground"
        >
          Continue <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
