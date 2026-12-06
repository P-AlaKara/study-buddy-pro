/* eslint-disable @typescript-eslint/no-explicit-any */
// Home page "Pick up where you left off": the signed-in student's resumable
// activities, read from their own rows only. Selection rules live in
// continue-activity.ts (pure, tested).
import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/features/auth/middleware";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { parsePathway } from "@/features/anatomy-lab/pathways/progress/migrate";
import type { MedicalCase } from "@/features/case-challenge/schema";
import { EXAM_GENERATOR_ENABLED } from "@/features/exam-generator/feature-flag";
import {
  anatomyItem,
  caseItem,
  examItem,
  selectContinueItems,
  type ContinueActivity,
  type ContinueItem,
} from "./continue-activity";
import { utcToday } from "./week-activity";
import { AppError, dbError } from "@/lib/errors/app-error";

// Enough recent rows per source to fill the list after invalid ones are dropped.
const ROWS_PER_SOURCE = 10;

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function must<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw dbError(result.error);
  return result.data;
}

async function caseItems(db: any, student: string): Promise<ContinueItem[]> {
  const rows: any[] =
    must(
      await db
        .from("case_encounters")
        .select("case_id,game,updated_at")
        .eq("student_id", student)
        .in("phase", ["investigate", "commit"])
        .order("updated_at", { ascending: false })
        .limit(ROWS_PER_SOURCE),
    ) ?? [];
  if (!rows.length) return [];
  const { listPublishedCases } = await import("@/server/cases/case-store.server");
  const published = new Map<string, MedicalCase>(
    (await listPublishedCases()).map((c) => [c.id, c]),
  );
  return rows
    .map((row) =>
      caseItem(
        { caseId: row.case_id, game: row.game, updatedAt: row.updated_at },
        published.get(row.case_id),
      ),
    )
    .filter((item): item is ContinueItem => !!item);
}

async function examItems(db: any, student: string): Promise<ContinueItem[]> {
  if (!EXAM_GENERATOR_ENABLED) return [];
  const attempts: any[] =
    must(
      await db
        .from("exam_attempts")
        .select("id,exam_id,status,current_index,updated_at")
        .eq("student_id", student)
        .eq("status", "in_progress")
        .order("updated_at", { ascending: false })
        .limit(ROWS_PER_SOURCE),
    ) ?? [];
  if (!attempts.length) return [];
  const [exams, answers] = await Promise.all([
    db
      .from("exams")
      .select("id,title,status,question_count")
      .eq("student_id", student)
      .in(
        "id",
        attempts.map((a) => a.exam_id),
      ),
    db
      .from("exam_answers")
      .select("attempt_id,selected_option,response_text,updated_at")
      .in(
        "attempt_id",
        attempts.map((a) => a.id),
      ),
  ]);
  const examById = new Map<string, any>(
    ((must(exams) as any[] | null) ?? []).map((e: any) => [e.id, e]),
  );
  const answered = new Map<string, number>();
  const lastAnswer = new Map<string, string>();
  for (const a of (must(answers) as any[] | null) ?? []) {
    if (a.selected_option != null || a.response_text != null)
      answered.set(a.attempt_id, (answered.get(a.attempt_id) ?? 0) + 1);
    const prev = lastAnswer.get(a.attempt_id);
    if (!prev || a.updated_at > prev) lastAnswer.set(a.attempt_id, a.updated_at);
  }
  return attempts
    .map((a) => {
      const exam = examById.get(a.exam_id);
      if (!exam) return null;
      const answerAt = lastAnswer.get(a.id);
      return examItem({
        examId: exam.id,
        title: exam.title,
        examStatus: exam.status,
        attemptStatus: a.status,
        questionCount: exam.question_count ?? 0,
        answered: answered.get(a.id) ?? 0,
        currentIndex: a.current_index ?? 0,
        lastActiveAt:
          answerAt && Date.parse(answerAt) > Date.parse(a.updated_at) ? answerAt : a.updated_at,
      });
    })
    .filter((item): item is ContinueItem => !!item);
}

async function anatomyItems(db: any, userId: string): Promise<ContinueItem[]> {
  if (!ANATOMY_LAB_ENABLED) return [];
  const rows: any[] =
    must(
      await db.from("anatomy_pathway_progress").select("pathway_id,progress").eq("user_id", userId),
    ) ?? [];
  return rows
    .map((row) => parsePathway(row.pathway_id, row.progress))
    .map((pp) => (pp ? anatomyItem(pp) : null))
    .filter((item): item is ContinueItem => !!item);
}

/** Whether the student has any recorded activity at all. */
async function hasAnyHistory(db: any, student: string, userId: string): Promise<boolean> {
  const counts = await Promise.all([
    db
      .from("case_encounters")
      .select("case_id", { count: "exact", head: true })
      .eq("student_id", student),
    db.from("exam_attempts").select("id", { count: "exact", head: true }).eq("student_id", student),
    db
      .from("osce_station_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    db
      .from("anatomy_pathway_progress")
      .select("pathway_id", { count: "exact", head: true })
      .eq("user_id", userId),
    db
      .from("flashcard_reviews")
      .select("id", { count: "exact", head: true })
      .eq("student_id", student),
  ]);
  return counts.some((r: any) => !r.error && (r.count ?? 0) > 0);
}

export const getContinueActivity = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<ContinueActivity> => {
    if (context.role !== "student" || !context.profileId) {
      return { items: [], hasHistory: false, unavailable: [] };
    }
    const db = await adminDb();
    const student = context.profileId;
    const sources = [
      { label: "Clinical cases", load: () => caseItems(db, student) },
      { label: "Practice exams", load: () => examItems(db, student) },
      { label: "Anatomy Lab", load: () => anatomyItems(db, context.userId) },
    ];
    const [results, hasHistory] = await Promise.all([
      Promise.allSettled(sources.map((s) => s.load())),
      hasAnyHistory(db, student, context.userId).catch(() => true),
    ]);
    const unavailable = sources
      .filter((_, i) => results[i]!.status === "rejected")
      .map((s) => s.label);
    if (unavailable.length === sources.length) {
      throw new AppError("Your recent activity could not be loaded.", "unknown");
    }
    const items = selectContinueItems(
      results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    );
    return { items, hasHistory: hasHistory || items.length > 0, unavailable };
  });

export interface WeekActivity {
  /** Today in the student's calendar (YYYY-MM-DD). */
  today: string;
  /** Study days of the current Mon–Sun week (YYYY-MM-DD). */
  days: string[];
}

/** This week's study days, in the student's calendar (the streak's calendar). */
export const getWeekActivity = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<WeekActivity> => {
    if (context.role !== "student" || !context.profileId) {
      return { today: utcToday(), days: [] };
    }
    const db = await adminDb();
    const week = must(await db.rpc("gamification_week", { p_student: context.profileId })) as {
      today?: unknown;
      days?: unknown;
    } | null;
    return {
      today: typeof week?.today === "string" ? week.today : utcToday(),
      days: Array.isArray(week?.days)
        ? week.days.filter((day): day is string => typeof day === "string")
        : [],
    };
  });
