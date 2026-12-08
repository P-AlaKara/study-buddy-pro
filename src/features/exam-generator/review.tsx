// Results + review (wireframe 8). The summary is computed server-side with no
// AI. The per-question review reveals correct answers/explanations (only now
// that the exam is submitted) and offers optional on-demand AI grading for
// written answers.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { logProblem } from "@/lib/log-problem";
import { Bar, Chip } from "./ui";
import {
  getExamReview,
  gradeWrittenAnswer,
  resetAttempt,
  type ExamReview as ExamReviewData,
} from "./exam-generator.functions";
import type { ExamAnswer, ExamQuestion } from "./types";
import { userMessage } from "@/lib/errors/classify";
import { handleError } from "@/lib/notify";

// Below lg the stat tiles tighten so three fit across a 320px phone, and the
// actions stack as full-width 48px buttons.
const RESULT_TILE = "clay-card p-5 text-center max-lg:px-2 max-lg:py-3.5";
const RESULT_VALUE = "font-display text-2xl font-black max-lg:text-xl max-lg:leading-tight";
const RESULT_LABEL = "mt-1 text-xs font-bold text-ink-soft max-lg:text-[11px] max-lg:leading-tight";
const ACTION_MOBILE = "max-lg:h-12 max-lg:text-[15px]";

export function ExamReview({ examId, onRetake }: { examId: string; onRetake: () => void }) {
  const navigate = useNavigate();
  const [data, setData] = useState<ExamReviewData | null>(null);
  const [error, setError] = useState("");
  const [showAnswers, setShowAnswers] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getExamReview({ data: { examId } }));
    } catch (err) {
      logProblem("Exam review", err);
      setError(userMessage(err, "Your results could not be loaded."));
    }
  }, [examId]);

  useEffect(() => void load(), [load]);

  // Re-read after a written answer is graded so the summary, topic performance
  // and weak areas pick up the new judgement. Kept separate from `load` so a
  // failed refresh never replaces results the student is already reading.
  const refresh = useCallback(async () => {
    try {
      setData(await getExamReview({ data: { examId } }));
    } catch (err) {
      logProblem("Exam review refresh", err);
    }
  }, [examId]);

  const retake = async () => {
    try {
      await resetAttempt({ data: { examId } });
      onRetake();
    } catch (err) {
      handleError(err, {
        scope: "Exam review: reset attempt",
        fallback: "We couldn't start a retake. Please try again.",
      });
    }
  };

  if (error) {
    return (
      <div className="clay-card bg-pink-soft p-6 text-sm font-semibold text-[color:var(--case-pink-ink)]">
        {error}
      </div>
    );
  }
  if (!data || !data.summary) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Loader2 className="size-7 animate-spin text-blue" />
      </div>
    );
  }

  const s = data.summary;
  const answerByQ = new Map(data.answers.map((a) => [a.questionId, a]));
  // Only MCQs and graded written answers can be judged correct, so the tile
  // below reports against that subset rather than every question.
  const graded = s.correct + s.incorrect;

  // Weak areas for a focused retake: topics the student scored below 70% on
  // (topicPerformance is already sorted weakest-first). If they aced everything,
  // fall back to their three lowest topics so the button is still useful.
  const gradedTopics = s.topicPerformance.filter((t) => t.total > 0);
  const weakTopics = (
    gradedTopics.filter((t) => t.percent < 70).length
      ? gradedTopics.filter((t) => t.percent < 70)
      : gradedTopics.slice(0, 3)
  )
    .slice(0, 6)
    .map((t) => t.topic);
  const focusQuery = weakTopics.join(", ");

  return (
    <div>
      {/* Hero summary */}
      <div className="flex flex-wrap items-center gap-5 max-lg:flex-nowrap max-lg:gap-4">
        <div className="flex size-28 shrink-0 flex-col items-center justify-center rounded-[36px] bg-mint shadow-[0_8px_0_#99d8b6] max-lg:size-24 max-lg:rounded-[30px] max-lg:shadow-[0_6px_0_#99d8b6]">
          <span className="font-display text-2xl font-black max-lg:text-xl">
            {s.answered}/{s.total}
          </span>
          <span className="text-[11px] font-bold text-[color:var(--case-mint-ink)]">answered</span>
        </div>
        <div className="max-lg:min-w-0">
          <p className="text-xs font-black uppercase tracking-widest text-[color:var(--case-mint-ink)] max-lg:text-[11px]">
            Results
          </p>
          <h1 className="mt-1 font-display text-3xl font-black max-md:text-[1.6rem] max-md:leading-tight md:text-4xl">
            Exam complete
          </h1>
          <p className="mt-1 max-w-md text-ink-soft max-lg:text-sm max-lg:leading-snug">
            {s.message}
          </p>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="mt-6 grid grid-cols-3 gap-3 max-lg:mt-5 max-lg:gap-2.5">
        <div className={RESULT_TILE + " bg-blue-soft"}>
          <p className={RESULT_VALUE}>
            {s.correct} / {graded}
          </p>
          <p className={RESULT_LABEL}>Correct of graded</p>
        </div>
        <div className={RESULT_TILE + " bg-pink-soft"}>
          <p className={RESULT_VALUE}>{s.incorrect + s.unanswered}</p>
          <p className={RESULT_LABEL}>Missed / unanswered</p>
        </div>
        <div className={RESULT_TILE + " bg-yellow-soft"}>
          <p className={RESULT_VALUE}>{s.savedFlashcards}</p>
          <p className={RESULT_LABEL}>Saved flashcards</p>
        </div>
      </div>

      {/* Where to focus */}
      {s.topicPerformance.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-display text-xl font-black">Where to focus next</h2>
          <div className="clay-card space-y-3 bg-card p-5 max-lg:space-y-4 max-lg:p-4">
            {s.topicPerformance.slice(0, 8).map((t) => {
              const tone = t.percent >= 80 ? "mint" : t.percent >= 50 ? "blue" : "pink";
              return (
                <div key={t.topic}>
                  <div className="flex items-center gap-3 text-sm max-lg:hidden">
                    <span className="w-40 shrink-0 truncate font-bold md:w-56">{t.topic}</span>
                    <div className="flex-1">
                      <Bar percent={t.percent} tone={tone} />
                    </div>
                    <span className="w-10 shrink-0 text-right text-xs font-bold text-muted-foreground">
                      {t.percent}%
                    </span>
                  </div>
                  {/* Phones: the full topic name (wrapping), then its bar. */}
                  <div className="text-sm lg:hidden">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 break-words font-bold leading-snug">{t.topic}</span>
                      <span className="shrink-0 text-xs font-bold leading-5 text-muted-foreground">
                        {t.percent}%
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <Bar percent={t.percent} tone={tone} label={`${t.topic}: ${t.percent}%`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {s.written > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          {s.written} written answer{s.written === 1 ? "" : "s"} can’t be scored automatically.
          Grade {s.written === 1 ? "it" : "them"} below so your weak areas account for
          {s.written === 1 ? " it" : " them"} too.
        </p>
      )}

      {/* Actions */}
      <div className="mt-6 grid gap-3 lg:grid-cols-4">
        <Button
          variant="secondary"
          aria-expanded={showAnswers}
          className={ACTION_MOBILE + " max-lg:clay-button max-lg:bg-lavender-soft"}
          onClick={() => setShowAnswers((v) => !v)}
        >
          <BookOpen /> {showAnswers ? "Hide answers" : "View answers & explanations"}
        </Button>
        <Button
          variant="yellow"
          className={ACTION_MOBILE}
          onClick={() => navigate({ to: "/flashcards" })}
        >
          Open my flashcards <ArrowRight />
        </Button>
        <Button
          variant="ghost"
          className={ACTION_MOBILE + " max-lg:border max-lg:border-border max-lg:bg-card"}
          onClick={() => void retake()}
        >
          <RotateCcw /> Retake
        </Button>
        <Button
          variant="blue"
          className={ACTION_MOBILE}
          onClick={() =>
            navigate({ to: "/exams/new", search: focusQuery ? { focus: focusQuery } : {} })
          }
        >
          <Sparkles /> {focusQuery ? "Target my weak areas" : "Generate another"}
        </Button>
      </div>

      {/* Answer review */}
      {showAnswers && (
        <section className="mt-8 space-y-4">
          <h2 className="font-display text-xl font-black">Answers &amp; explanations</h2>
          {data.questions.map((q, i) => (
            <QuestionReview
              key={q.id}
              examId={examId}
              index={i}
              question={q}
              answer={answerByQ.get(q.id) ?? null}
              onGraded={() => void refresh()}
            />
          ))}
        </section>
      )}
    </div>
  );
}

function QuestionReview({
  examId,
  index,
  question,
  answer,
  onGraded,
}: {
  examId: string;
  index: number;
  question: ExamQuestion;
  answer: ExamAnswer | null;
  onGraded: () => void;
}) {
  const [grade, setGrade] = useState<{
    verdict: string;
    feedback: string;
    sufficientUnderstanding: boolean;
  } | null>(
    answer?.aiVerdict
      ? {
          verdict: answer.aiVerdict,
          feedback: answer.aiFeedback ?? "",
          sufficientUnderstanding: answer.isCorrect === true,
        }
      : null,
  );
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState("");

  const runGrade = async () => {
    setGrading(true);
    setGradeError("");
    try {
      const res = await gradeWrittenAnswer({ data: { examId, questionId: question.id } });
      setGrade({
        verdict: res.verdict,
        feedback: res.feedback,
        sufficientUnderstanding: res.sufficientUnderstanding,
      });
      onGraded();
    } catch (err) {
      logProblem("Grade written answer", err);
      setGradeError(userMessage(err, "Grading failed."));
    } finally {
      setGrading(false);
    }
  };

  const isMcq = question.type === "mcq";
  const correct = answer?.isCorrect;

  return (
    <article className="clay-card bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <Chip tone="blue">
          {question.topic} · {question.type.toUpperCase()}
        </Chip>
        {isMcq ? (
          correct ? (
            <Chip tone="mint">
              <CheckCircle2 className="size-3" /> Correct
            </Chip>
          ) : (
            <Chip tone="pink">
              <XCircle className="size-3" /> {answer?.selectedOption ? "Incorrect" : "Unanswered"}
            </Chip>
          )
        ) : grade ? (
          grade.sufficientUnderstanding ? (
            <Chip tone="mint">
              <CheckCircle2 className="size-3" /> Understood
            </Chip>
          ) : (
            <Chip tone="pink">
              <XCircle className="size-3" /> Needs review
            </Chip>
          )
        ) : null}
      </div>
      <h3 className="mt-3 whitespace-pre-line font-display font-black leading-relaxed">
        {index + 1}. {question.questionText}
      </h3>

      {isMcq && question.options && (
        <div className="mt-3 space-y-2">
          {question.options.map((opt) => {
            const isCorrectOpt = opt.id === question.correctOption;
            const isPicked = opt.id === answer?.selectedOption;
            return (
              <div
                key={opt.id}
                className={`rounded-xl p-3 text-sm ${
                  isCorrectOpt
                    ? "bg-mint-soft ring-1 ring-mint"
                    : isPicked
                      ? "bg-pink-soft ring-1 ring-pink"
                      : "bg-muted/40"
                }`}
              >
                <span className="font-bold">{opt.id}.</span> {opt.text}
                {isCorrectOpt && (
                  <span className="ml-2 text-xs font-bold text-[color:var(--case-mint-ink)]">
                    ✓ correct
                  </span>
                )}
                {isPicked && !isCorrectOpt && (
                  <span className="ml-2 text-xs font-bold text-[color:var(--case-pink-ink)]">
                    your answer
                  </span>
                )}
                {question.optionExplanations?.[opt.id] && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {question.optionExplanations[opt.id]}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!isMcq && (
        <div className="mt-3 space-y-3 text-sm">
          <div>
            <p className="text-xs font-extrabold uppercase text-muted-foreground">Your answer</p>
            <p className="mt-1 whitespace-pre-line rounded-xl bg-muted/40 p-3">
              {answer?.responseText?.trim() || "— (no answer)"}
            </p>
          </div>
          {question.modelAnswer && (
            <div>
              <p className="text-xs font-extrabold uppercase text-muted-foreground">
                Expected answer
              </p>
              <p className="mt-1 whitespace-pre-line rounded-xl bg-mint-soft p-3">
                {question.modelAnswer}
              </p>
            </div>
          )}
          {question.rubric && question.rubric.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase text-muted-foreground">
                Marking guide
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {question.rubric.map((r, i) => (
                  <li key={i}>
                    <span className="font-bold">({r.marks})</span> {r.point}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {grade ? (
            <div
              className={`rounded-xl p-3 ${
                grade.sufficientUnderstanding ? "bg-mint-soft" : "bg-pink-soft"
              }`}
            >
              <p
                className={`text-xs font-extrabold uppercase ${
                  grade.sufficientUnderstanding
                    ? "text-[color:var(--case-mint-ink)]"
                    : "text-[color:var(--case-pink-ink)]"
                }`}
              >
                {grade.sufficientUnderstanding ? "Sufficient understanding" : "Not yet sufficient"}{" "}
                · {grade.verdict.replace("_", " ")}
              </p>
              <p className="mt-1">{grade.feedback}</p>
            </div>
          ) : answer?.responseText?.trim() ? (
            <Button variant="blue" size="sm" disabled={grading} onClick={() => void runGrade()}>
              {grading ? <Loader2 className="animate-spin" /> : <Sparkles />} Grade my answer
            </Button>
          ) : null}
          {gradeError && (
            <p className="text-xs font-semibold text-[color:var(--case-pink-ink)]">{gradeError}</p>
          )}
        </div>
      )}

      {question.explanation && (
        <div className="mt-3 rounded-xl bg-blue-soft/60 p-3 text-sm">
          <span className="font-bold">Why:</span> {question.explanation}
        </div>
      )}
      {(question.sourceRef || question.sourceDocument) && (
        <p className="mt-2 text-xs text-muted-foreground">
          Source: {question.sourceRef || question.sourceDocument}
        </p>
      )}
    </article>
  );
}
