// Server-only: asks the database to award XP for a completion that a server
// function has just saved. The database re-reads the saved source record,
// decides whether it qualifies and how much it earns, and records the award
// once (repeating a call is harmless). Only ids go in; amounts never do.
//
// Awarding never fails the student's action: the completion is already saved,
// and the next call for the same source (a retry, the next pathway save)
// records anything a failed call missed.
import { logError } from "@/lib/errors/log";
import { parseReward, type Reward } from "./reward";

interface RpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
}

async function award(
  db: RpcClient,
  fn: string,
  args: Record<string, unknown>,
): Promise<Reward | null> {
  try {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    return parseReward(data);
  } catch (error) {
    logError({ scope: `Gamification: ${fn}`, error, level: "warn" });
    return null;
  }
}

export function awardOsceAttempt(db: RpcClient, studentId: string, attemptId: string) {
  return award(db, "gamification_award_osce_attempt", {
    p_student: studentId,
    p_attempt: attemptId,
  });
}

export function awardExamAttempt(db: RpcClient, studentId: string, attemptId: string) {
  return award(db, "gamification_award_exam_attempt", {
    p_student: studentId,
    p_attempt: attemptId,
  });
}

export function awardFlashcardReview(db: RpcClient, studentId: string, flashcardId: string) {
  return award(db, "gamification_award_flashcard_review", {
    p_student: studentId,
    p_flashcard: flashcardId,
  });
}

export function awardLabModules(
  db: RpcClient,
  studentId: string,
  pathwayId: string,
  moduleIds: string[],
) {
  if (moduleIds.length === 0) return Promise.resolve(null);
  return award(db, "gamification_award_lab_modules", {
    p_student: studentId,
    p_pathway: pathwayId,
    p_modules: moduleIds,
  });
}

/** Read the reward inside save_case_encounter's result (null when none was due). */
export function rewardFromCaseSave(data: unknown): Reward | null {
  if (!data || typeof data !== "object") return null;
  return parseReward((data as { award?: unknown }).award);
}
