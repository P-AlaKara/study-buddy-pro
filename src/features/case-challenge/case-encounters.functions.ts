/* eslint-disable @typescript-eslint/no-explicit-any */
// The account copy of a student's case encounter (public.case_encounters), so a
// case resumes on any device and the home page can list cases in progress.
// Every read and write is scoped to the signed-in student; the browser keeps
// its own copy too (use-case-persistence.ts) and the screen reconciles the two.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import type { GameState } from "./engine";
import { isSavedGame } from "./encounter-validity";
import { verifyCaseCompletion } from "./completion";
import { AppError } from "@/lib/errors/app-error";
import { logError } from "@/lib/errors/log";
import type { Reward } from "@/features/gamification/reward";

const MAX_GAME_CHARS = 400_000;
const MAX_NOTES_CHARS = 20_000;

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Case progress belongs to students; coaches have no encounters. */
function studentOf(context: { profileId: string | null; role: string | null }): string | null {
  return context.role === "student" && context.profileId ? context.profileId : null;
}

export interface AccountEncounter {
  game: GameState;
  notes: string;
  updatedAt: string;
}

export const loadMyCaseEncounter = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => z.object({ caseId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<AccountEncounter | null> => {
    const student = studentOf(context);
    if (!student) return null;
    const db = await adminDb();
    const { data: row, error } = await db
      .from("case_encounters")
      .select("game,notes,updated_at")
      .eq("student_id", student)
      .eq("case_id", data.caseId)
      .maybeSingle();
    if (error) throw new AppError("Your case progress could not be loaded.", "unknown");
    if (!row || !isSavedGame(row.game, data.caseId)) return null;
    return { game: row.game, notes: row.notes ?? "", updatedAt: row.updated_at };
  });

export const saveMyCaseEncounter = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        caseId: z.string().uuid(),
        game: z.unknown(),
        notes: z.string().max(MAX_NOTES_CHARS),
      })
      .refine((v) => isSavedGame(v.game, v.caseId), "Invalid encounter.")
      .refine(
        (v) => JSON.stringify(v.game).length <= MAX_GAME_CHARS,
        "This encounter is too large to save.",
      )
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: true; reward: Reward | null }> => {
    const student = studentOf(context);
    if (!student) throw new AppError("Case progress is saved for student accounts.", "forbidden");
    const phase = (data.game as { phase: string }).phase;
    const db = await adminDb();

    // A debrief may complete the case: check it against the published case
    // first (the database only records a completion on the save that enters
    // the debrief, and only when this check passed).
    let verified = false;
    const enteringDebrief =
      phase === "debrief" &&
      (
        await db
          .from("case_encounters")
          .select("phase")
          .eq("student_id", student)
          .eq("case_id", data.caseId)
          .maybeSingle()
      ).data?.phase !== "debrief";
    if (enteringDebrief) {
      const { findPublishedCase } = await import("@/server/cases/case-store.server");
      const definition = await findPublishedCase(data.caseId);
      const check = definition
        ? verifyCaseCompletion(data.game, definition)
        : { ok: false as const, reason: "case_not_published" };
      verified = check.ok;
      if (!check.ok) {
        logError({
          scope: "Case: completion not credited",
          error: new Error(check.reason),
          level: "warn",
          context: { caseId: data.caseId },
        });
      }
    }

    // Saves the encounter, counts a completion when it first reaches the
    // debrief and awards its XP, all in one transaction (concurrent saves of
    // the same debrief count once).
    const { data: saved, error } = await db.rpc("save_case_encounter", {
      p_student: student,
      p_case: data.caseId,
      p_game: data.game,
      p_notes: data.notes,
      p_completion_verified: verified,
    });
    if (error) throw new AppError("Your case progress could not be saved.", "unknown");
    const { rewardFromCaseSave } = await import("@/features/gamification/award.server");
    return { ok: true, reward: rewardFromCaseSave(saved) };
  });
