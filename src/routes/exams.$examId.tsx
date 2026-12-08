import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { logProblem } from "@/lib/log-problem";
import { CoverageOverview, FailedExam } from "@/features/exam-generator/coverage-overview";
import { GenerationProgress } from "@/features/exam-generator/generation-progress";
import { ExamPlayer } from "@/features/exam-generator/player";
import { ExamReview } from "@/features/exam-generator/review";
import {
  getExamOverview,
  retryExam,
  deleteExam,
} from "@/features/exam-generator/exam-generator.functions";
import type { ExamOverview } from "@/features/exam-generator/types";
import { ExamMobileHeader } from "@/features/exam-generator/ui";
import { userMessage } from "@/lib/errors/classify";
import { handleError } from "@/lib/notify";

const search = z.object({
  mode: z.enum(["take", "review"]).optional().catch(undefined),
});

export const Route = createFileRoute("/exams/$examId")({
  validateSearch: search,
  head: () => ({ meta: [{ title: "Exam | Jua" }] }),
  component: ExamDetailPage,
});

function ExamDetailPage() {
  const { examId } = Route.useParams();
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ExamOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refetch = useCallback(async () => {
    try {
      setOverview(await getExamOverview({ data: { examId } }));
      setError("");
    } catch (err) {
      logProblem("Exam overview", err);
      setError(userMessage(err, "This exam could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => void refetch(), [refetch]);

  const goTake = () =>
    navigate({ to: "/exams/$examId", params: { examId }, search: { mode: "take" } });
  const goReview = () =>
    navigate({ to: "/exams/$examId", params: { examId }, search: { mode: "review" } });

  const retry = async () => {
    try {
      await retryExam({ data: { examId } });
      await refetch();
    } catch (err) {
      handleError(err, {
        scope: "Exam: retry generation",
        fallback: "This exam can’t be retried right now.",
      });
    }
  };
  const remove = async () => {
    if (!window.confirm("Delete this exam?")) return;
    try {
      await deleteExam({ data: { examId } });
      await navigate({ to: "/exams" });
    } catch (err) {
      handleError(err, { scope: "Exam: delete", fallback: "We couldn't delete this exam." });
    }
  };

  // Desktop's back link; below lg the app bar (ExamMobileHeader) does this.
  // The player draws its own app bar, with the exam timer in it.
  const DesktopBackLink = (
    <Link
      to="/exams"
      className="mb-5 hidden items-center gap-1 text-sm font-extrabold text-muted-foreground hover:text-foreground lg:inline-flex"
    >
      <ArrowLeft size={16} /> Exam Generator
    </Link>
  );
  const BackLink = (
    <>
      <ExamMobileHeader />
      {DesktopBackLink}
    </>
  );

  if (loading) {
    return (
      <>
        <ExamMobileHeader />
        <div className="grid min-h-60 place-items-center">
          <Loader2 className="size-7 animate-spin text-blue" />
        </div>
      </>
    );
  }
  if (error || !overview) {
    return (
      <div>
        {BackLink}
        <div className="clay-card bg-pink-soft p-6 text-sm font-semibold text-[color:var(--case-pink-ink)]">
          {error || "Exam not found."}
        </div>
      </div>
    );
  }

  if (overview.status === "generating") {
    return (
      <>
        <ExamMobileHeader />
        <GenerationProgress examId={examId} onComplete={() => void refetch()} />
      </>
    );
  }
  if (overview.status === "failed") {
    return (
      <div>
        {BackLink}
        <FailedExam
          overview={overview}
          canRetry
          onRetry={() => void retry()}
          onDelete={() => void remove()}
        />
      </div>
    );
  }

  // ready | partial
  if (mode === "take") {
    return (
      <div>
        {DesktopBackLink}
        <ExamPlayer examId={examId} onSubmitted={goReview} />
      </div>
    );
  }
  if (mode === "review") {
    return (
      <div>
        {BackLink}
        <ExamReview examId={examId} onRetake={goTake} />
      </div>
    );
  }
  return (
    <div>
      {BackLink}
      <CoverageOverview overview={overview} onStart={goTake} resuming={false} />
    </div>
  );
}
