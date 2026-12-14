/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";

// All handlers derive ownership from the session (context.profileId); the
// browser never supplies a student id. Leaderboards and search intentionally
// read shared/public columns across users.

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

// --- Notifications ---------------------------------------------------------
export const getUnreadNotificationCount = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<number> => {
    const db = await adminDb();
    const { count } = await db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("student_id", context.profileId)
      .eq("is_read", false);
    return count ?? 0;
  });

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const db = await adminDb();
    const { data } = await db
      .from("notifications")
      .select("*")
      .eq("student_id", context.profileId)
      .order("created_at", { ascending: false })
      .limit(40);
    return (data ?? []) as any[];
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    await db
      .from("notifications")
      .update({ is_read: true })
      .eq("id", data.id)
      .eq("student_id", context.profileId);
  });

export const updateNotificationPrefs = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((d) => z.object({ prefs: z.record(z.string(), z.boolean()) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    await db
      .from("students")
      .update({ notification_prefs: data.prefs })
      .eq("user_id", context.userId);
  });

// --- Achievements / celebration -------------------------------------------
export const getEarnedAchievements = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const db = await adminDb();
    const [{ data: earned }, { data: all }] = await Promise.all([
      db.from("student_achievements").select("achievement_id").eq("student_id", context.profileId),
      db.from("achievements").select("*"),
    ]);
    return {
      earnedIds: (earned ?? [])
        .map((x: any) => x.achievement_id)
        .filter((x: any): x is string => Boolean(x)),
      all: (all ?? []) as any[],
    };
  });

// --- Saved items -----------------------------------------------------------
export const getSavedState = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((d) =>
    z.object({ contentType: z.string().max(40), contentId: z.string().max(200) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<boolean> => {
    const db = await adminDb();
    const { data: row } = await db
      .from("saved_items")
      .select("id")
      .eq("student_id", context.profileId)
      .eq("content_type", data.contentType)
      .eq("content_id", data.contentId)
      .maybeSingle();
    return Boolean(row);
  });

export const toggleSavedItem = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((d) =>
    z
      .object({
        contentType: z.enum(["case", "resource"]),
        contentId: z.string().max(200),
        title: z.string().max(300),
        href: z.string().max(2000),
        save: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    if (data.save) {
      await db.from("saved_items").insert({
        student_id: context.profileId,
        content_type: data.contentType,
        content_id: data.contentId,
        title: data.title,
        related_link: data.href,
      });
    } else {
      await db
        .from("saved_items")
        .delete()
        .eq("student_id", context.profileId)
        .eq("content_type", data.contentType)
        .eq("content_id", data.contentId);
    }
  });

// --- Profile progress --------------------------------------------------------
// Only what the profile shows: activity totals and badges. XP, level and streak
// already come with the profile itself.
export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const db = await adminDb();
    const id = context.profileId;
    const [cases, osce, reviews, achievements, earned] = await Promise.all([
      // Distinct cases the student has taken to the debrief.
      db
        .from("case_encounters")
        .select("case_id", { count: "exact", head: true })
        .eq("student_id", id)
        .gt("completions", 0),
      db
        .from("osce_station_attempts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId),
      db
        .from("flashcard_reviews")
        .select("id", { count: "exact", head: true })
        .eq("student_id", id),
      db.from("achievements").select("*").order("name"),
      db.from("student_achievements").select("achievement_id,earned_at").eq("student_id", id),
    ]);
    return {
      cases: (cases.count as number | null) ?? 0,
      osceAttempts: (osce.count as number | null) ?? 0,
      reviews: (reviews.count as number | null) ?? 0,
      achievements: achievements.data ?? [],
      earned: (earned.data ?? []).map((e: any) => ({
        achievement_id: e.achievement_id ?? "",
        earned_at: e.earned_at,
      })),
    };
  });

// --- Global search ---------------------------------------------------------
export interface SearchResult {
  cases: { id: string; title: string; specialty: string; topic: string }[];
  decks: { id: string; title: string; subject: string; topic: string }[];
}

export const searchLibrary = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((d) => z.object({ term: z.string().trim().min(2).max(100) }).parse(d))
  .handler(async ({ data, context }): Promise<SearchResult> => {
    const db = await adminDb();
    // The term goes into a PostgREST filter string, where , . : ( ) " \ are
    // syntax and % _ * are wildcards. Anything but letters, digits, spaces,
    // hyphens and apostrophes becomes "_" (match any one character), so the
    // term can't add filter clauses and "ACE/ARB" still finds "ACE/ARB".
    const safeTerm = data.term.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, "_");
    const term = `%${safeTerm}%`;
    const [cases, decks] = await Promise.all([
      // Published Case Challenge cases (by title and specialty; never the diagnosis).
      db
        .from("clinical_cases")
        .select(
          "id,title:published->>title,specialty:published->specialty,setting:published->>setting",
        )
        .not("published", "is", null),
      // Personal decks are only matched for their owner; official decks for all.
      db
        .from("flashcard_decks")
        .select("id,title,subject,topic,is_official,owner_student_id")
        .or(`title.ilike.${term},topic.ilike.${term},subject.ilike.${term}`)
        .limit(20),
    ]);
    const deckRows = (decks.data ?? [])
      .filter((d: any) => d.is_official || d.owner_student_id === context.profileId)
      .slice(0, 6);
    return {
      cases: (
        (cases.data ?? []) as { id: string; title: string; specialty: string[]; setting: string }[]
      )
        .filter((item) =>
          [item.title, ...(item.specialty ?? [])].some((value) =>
            String(value ?? "")
              .toLowerCase()
              .includes(data.term.toLowerCase()),
          ),
        )
        .slice(0, 6)
        .map((item) => ({
          id: item.id,
          title: item.title,
          specialty: (item.specialty ?? []).join(", "),
          topic: item.setting ?? "",
        })),
      decks: deckRows,
    };
  });
