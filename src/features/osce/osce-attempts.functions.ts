/* eslint-disable @typescript-eslint/no-explicit-any */
// OSCE attempt records: AI availability for the setup screen, durable attempt
// history (every format, including Guided), and per-station summaries for the
// scenario library. Marks are always recomputed on the server.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { osceAiAvailability, type OsceAiAvailability } from "./ai/access.server";
import {
  adminDb,
  loadAiResults,
  ownedSession,
  parseState,
  stationForId,
  taskStationForId,
} from "./ai/session-store.server";
import { findOsceStation } from "./catalog";
import type { ExaminerTextGrade, OsceState } from "./engine";
import { evaluateConversationAttempt, type StationEvaluation } from "./evaluation";
import { OSCE_RATING_LABELS } from "./progress";
import { replayConversationAttempt, replayTaskAttempt } from "./replay";
import { OSCE_INTERACTION_FORMATS, OSCE_MODES } from "./schema";
import { evaluateTaskAttempt, type TaskAiEvaluation } from "./task-engine";
import { AppError } from "@/lib/errors/app-error";
import type { Reward } from "@/features/gamification/reward";

export const getOsceAiAvailability = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<OsceAiAvailability> => osceAiAvailability(context));

function ratingLabel(state: OsceState): string | null {
  return state.finalResult ? OSCE_RATING_LABELS[state.finalResult.rating] : null;
}

export const recordOsceAttempt = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        clientAttemptId: z.string().uuid(),
        stationId: z.string().min(1).max(120),
        mode: z.enum(OSCE_MODES),
        format: z.enum(OSCE_INTERACTION_FORMATS),
        aiSessionId: z.string().uuid().nullable(),
        startedAt: z.string().datetime().nullable(),
        state: z.unknown(),
      })
      .parse(input),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ attemptId: string; evaluation: StationEvaluation; reward: Reward | null }> => {
      const station = findOsceStation(data.stationId);
      if (!station) throw new AppError("OSCE station not found.", "not_found");
      const db = await adminDb();
      // XP for the saved attempt (decided by the database from the stored row).
      // A retried save re-asks, which also records an award a failed call missed.
      const rewardFor = async (attemptId: string) => {
        if (context.role !== "student" || !context.profileId) return null;
        const { awardOsceAttempt } = await import("@/features/gamification/award.server");
        return awardOsceAttempt(db, context.profileId, attemptId);
      };

      const { data: existing } = await db
        .from("osce_station_attempts")
        .select("id,evaluation")
        .eq("user_id", context.userId)
        .eq("client_attempt_id", data.clientAttemptId)
        .maybeSingle();
      if (existing) {
        return {
          attemptId: existing.id,
          evaluation: existing.evaluation,
          reward: await rewardFor(existing.id),
        };
      }

      let evaluation: StationEvaluation;
      let verification: "server_session" | "server_recomputed";
      if (station.kind === "conversation") {
        if (data.aiSessionId) {
          const session = await ownedSession(db, data.aiSessionId, context.userId);
          const sessionStation = stationForId(session.station_id);
          if (sessionStation.id !== station.id)
            throw new AppError("Session and station do not match.", "validation");
          const state = parseState(session.engine_state, sessionStation);
          if (state.status !== "complete")
            throw new AppError("Complete the station before saving it.", "validation");
          evaluation = evaluateConversationAttempt(state, sessionStation, ratingLabel(state));
          verification = "server_session";
        } else {
          const state = replayConversationAttempt(data.state, station);
          evaluation = evaluateConversationAttempt(state, station, ratingLabel(state));
          verification = "server_recomputed";
        }
      } else {
        const taskStation = taskStationForId(station.id);
        let aiEvaluation: TaskAiEvaluation | null = null;
        const vivaGrades = new Map<string, ExaminerTextGrade>();
        if (data.aiSessionId) {
          const session = await ownedSession(db, data.aiSessionId, context.userId);
          if (session.station_id !== station.id)
            throw new AppError("Session and station do not match.", "validation");
          for (const result of await loadAiResults(db, session.id, context.userId)) {
            if (result.kind === "task_evaluation") aiEvaluation = result.output as TaskAiEvaluation;
            if (result.kind === "viva_grade")
              vivaGrades.set(result.ref, result.output as ExaminerTextGrade);
          }
        }
        const state = replayTaskAttempt(data.state, taskStation, {
          evaluation: aiEvaluation,
          vivaGrades,
        });
        evaluation = evaluateTaskAttempt(state, taskStation);
        verification = "server_recomputed";
      }
      if (evaluation.format !== data.format && !evaluation.formatsUsed.includes(data.format)) {
        evaluation = { ...evaluation, format: data.format };
      }

      const { data: inserted, error } = await db
        .from("osce_station_attempts")
        .insert({
          user_id: context.userId,
          client_attempt_id: data.clientAttemptId,
          station_id: station.id,
          station_type: station.type,
          session_mode: data.mode,
          interaction_format: evaluation.format,
          formats_used: evaluation.formatsUsed,
          assisted: evaluation.assisted,
          ai_session_id: data.aiSessionId,
          marks_awarded: evaluation.marksAwarded,
          marks_available: evaluation.marksAvailable,
          percent: evaluation.percent,
          safety_flag_count: evaluation.safetyFlags.length,
          uncertain_count: evaluation.uncertainCount,
          evaluation,
          verification,
          started_at: data.startedAt,
        })
        .select("id")
        .single();
      if (error?.code === "23505") {
        // The same attempt was saved by a concurrent request: return that one.
        const { data: saved } = await db
          .from("osce_station_attempts")
          .select("id,evaluation")
          .eq("user_id", context.userId)
          .eq("client_attempt_id", data.clientAttemptId)
          .maybeSingle();
        if (saved) {
          return {
            attemptId: saved.id,
            evaluation: saved.evaluation,
            reward: await rewardFor(saved.id),
          };
        }
      }
      if (error || !inserted) {
        console.error("[OSCE] attempt insert failed", { message: error?.message });
        throw new AppError("Your attempt could not be saved to your account.", "unknown");
      }
      const attemptId = inserted.id as string;
      return { attemptId, evaluation, reward: await rewardFor(attemptId) };
    },
  );

export interface OsceAttemptSummary {
  stationId: string;
  attempts: number;
  bestPercent: number;
  bestFormat: string;
  bestMode: string;
  lastCompletedAt: string;
}

export const listMyOsceAttempts = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<OsceAttemptSummary[]> => {
    const db = await adminDb();
    const { data, error } = await db
      .from("osce_station_attempts")
      .select("station_id,percent,interaction_format,session_mode,completed_at")
      .eq("user_id", context.userId)
      .order("completed_at", { ascending: false })
      .limit(500);
    if (error) throw new AppError("Your OSCE history could not be loaded.", "unknown");
    const summaries = new Map<string, OsceAttemptSummary>();
    for (const row of (data ?? []) as any[]) {
      const current = summaries.get(row.station_id);
      if (!current) {
        summaries.set(row.station_id, {
          stationId: row.station_id,
          attempts: 1,
          bestPercent: row.percent,
          bestFormat: row.interaction_format,
          bestMode: row.session_mode,
          lastCompletedAt: row.completed_at,
        });
        continue;
      }
      current.attempts += 1;
      if (row.percent > current.bestPercent) {
        current.bestPercent = row.percent;
        current.bestFormat = row.interaction_format;
        current.bestMode = row.session_mode;
      }
    }
    return [...summaries.values()];
  });
