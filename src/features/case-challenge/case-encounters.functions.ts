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
import { AppError } from "@/lib/errors/app-error";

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
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const student = studentOf(context);
    if (!student) throw new AppError("Case progress is saved for student accounts.", "forbidden");
    const phase = (data.game as { phase: string }).phase;
    const db = await adminDb();
    const { data: existing, error: readError } = await db
      .from("case_encounters")
      .select("phase,completions")
      .eq("student_id", student)
      .eq("case_id", data.caseId)
      .maybeSingle();
    if (readError) throw new AppError("Your case progress could not be saved.", "unknown");
    // Count a completion once, when the encounter first reaches the debrief.
    const completions =
      (existing?.completions ?? 0) + (phase === "debrief" && existing?.phase !== "debrief" ? 1 : 0);
    const { error } = await db.from("case_encounters").upsert(
      {
        student_id: student,
        case_id: data.caseId,
        phase,
        game: data.game,
        notes: data.notes,
        completions,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "student_id,case_id" },
    );
    if (error) throw new AppError("Your case progress could not be saved.", "unknown");
    return { ok: true };
  });
