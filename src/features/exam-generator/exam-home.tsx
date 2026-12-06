// Exam Generator entry page: page header and the student's saved exams
// (resumable while generating or in progress).
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { FileText, Loader2, Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, SectionHeader } from "@/components/page-header";
import { InlineError } from "@/components/errors/inline-error";
import { logProblem } from "@/lib/log-problem";
import { Chip } from "./ui";
import { deleteExam, listExams } from "./exam-generator.functions";
import type { ExamListItem } from "./types";
import { userMessage } from "@/lib/errors/classify";
import { handleError } from "@/lib/notify";

export function ExamHome() {
  const navigate = useNavigate();
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setExams(await listExams());
      setError("");
    } catch (err) {
      logProblem("Exam Generator library", err);
      setError(userMessage(err, "Your exams could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => void load(), [load]);

  // Keep the library fresh while an exam is still generating.
  useEffect(() => {
    if (!exams.some((e) => e.status === "generating")) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [exams, load]);

  const openExam = (exam: ExamListItem) => {
    if (exam.status === "generating")
      return navigate({ to: "/exams/$examId", params: { examId: exam.id } });
    if (exam.attempt?.status === "submitted")
      return navigate({
        to: "/exams/$examId",
        params: { examId: exam.id },
        search: { mode: "review" },
      });
    if (exam.attempt?.status === "in_progress")
      return navigate({
        to: "/exams/$examId",
        params: { examId: exam.id },
        search: { mode: "take" },
      });
    return navigate({ to: "/exams/$examId", params: { examId: exam.id } });
  };

  const remove = async (exam: ExamListItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Delete “${exam.title}” and its questions? This can’t be undone.`)) return;
    setExams((cur) => cur.filter((x) => x.id !== exam.id));
    try {
      await deleteExam({ data: { examId: exam.id } });
    } catch (err) {
      handleError(err, {
        scope: "Exam library: delete exam",
        fallback: "We couldn't delete that exam.",
      });
      void load();
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Exam Generator"
        description="Upload notes and slides to generate a practice exam. Save questions to flashcards as you work."
        actions={
          <Button variant="blue" onClick={() => navigate({ to: "/exams/new" })}>
            <Plus /> New exam
          </Button>
        }
      />

      <section className="space-y-4">
        <SectionHeader title="Your exams" />

        {error && <InlineError message={error} onRetry={() => void load()} />}

        {loading ? (
          <div className="clay-card grid min-h-40 place-items-center bg-card">
            <Loader2 className="size-6 animate-spin text-blue" />
          </div>
        ) : exams.length === 0 ? (
          !error && (
            <EmptyState
              icon={<FileText />}
              title="No exams yet"
              description="Upload lecture notes or slides to generate your first exam."
              action={
                <Button variant="blue" onClick={() => navigate({ to: "/exams/new" })}>
                  <Plus /> New exam
                </Button>
              }
            />
          )
        ) : (
          <div className="space-y-3">
            {exams.map((exam) => (
              <button
                key={exam.id}
                onClick={() => openExam(exam)}
                className="clay-card flex w-full items-center gap-4 bg-card p-4 text-left"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blue-soft text-blue">
                  <FileText size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-display font-black">{exam.title}</h3>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {exam.sourceDocuments.map((d) => d.name).join(" · ") || "Generated exam"}
                  </p>
                </div>
                {exam.focusAreas && (
                  <span className="hidden sm:block">
                    <Chip tone="lavender">
                      <Target className="size-3" /> Focused
                    </Chip>
                  </span>
                )}
                <StatusChip exam={exam} />
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`Delete ${exam.title}`}
                  onClick={(e) => void remove(exam, e)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ")
                      void remove(exam, e as unknown as React.MouseEvent);
                  }}
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-pink-soft hover:text-[color:var(--case-pink-ink)]"
                >
                  <Trash2 size={16} />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatusChip({ exam }: { exam: ExamListItem }) {
  if (exam.status === "generating")
    return (
      <Chip tone="lavender">
        <Loader2 className="size-3 animate-spin" /> Generating…
      </Chip>
    );
  if (exam.status === "failed") return <Chip tone="pink">Failed</Chip>;
  if (exam.attempt?.status === "submitted")
    return (
      <Chip tone="mint">
        Completed · {exam.attempt.answered} / {exam.attempt.total} answered
      </Chip>
    );
  if (exam.attempt?.status === "in_progress")
    return (
      <Chip tone="yellow">
        {exam.attempt.answered} / {exam.attempt.total} answered
      </Chip>
    );
  return <Chip tone="blue">{exam.questionCount} questions</Chip>;
}
