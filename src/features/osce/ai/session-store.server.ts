/* eslint-disable @typescript-eslint/no-explicit-any */
// Server-only persistence helpers for OSCE AI sessions (free-form and voice
// conversations, Free-form task stations). Every mutation is owner-scoped,
// uses optimistic revisions plus an in-flight request lock, and is idempotent
// per client request ID. AI calls are counted under database locks.
import type { OsceState } from "../engine";
import { OSCE_MODES, type OsceStation } from "../schema";
import { OSCE_STATIONS } from "../stations";
import { OSCE_TASK_STATIONS } from "../stations/tasks";
import type { OsceTaskStation } from "../task-schema";
import { AppError, dbError } from "@/lib/errors/app-error";

export const SESSION_CALL_LIMIT = 50;
export const USER_HOURLY_CALL_LIMIT = 120;

export type OsceAiCallKind = "interaction" | "nudge" | "feedback" | "voice" | "evaluation" | "viva";

export async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export function stationForId(stationId: string): OsceStation {
  const station = OSCE_STATIONS.find((candidate) => candidate.id === stationId);
  if (!station) throw new AppError("OSCE station not found.", "not_found");
  return station;
}

export function taskStationForId(stationId: string): OsceTaskStation {
  const station = OSCE_TASK_STATIONS.find((candidate) => candidate.id === stationId);
  if (!station) throw new AppError("OSCE station not found.", "not_found");
  return station;
}

export function parseState(value: unknown, station: OsceStation): OsceState {
  if (!value || typeof value !== "object") throw new Error("The OSCE session state is invalid.");
  const state = structuredClone(value) as OsceState;
  if (
    state.version !== 2 ||
    state.stationId !== station.id ||
    !OSCE_MODES.includes(state.mode) ||
    !Number.isInteger(state.sessionSeed) ||
    !Array.isArray(state.completedActions) ||
    !Array.isArray(state.interactions) ||
    !Array.isArray(state.revealedFactIds)
  ) {
    throw new Error("The OSCE session state is invalid.");
  }
  const cardIds = new Set(station.cards.map((card) => card.id));
  const factIds = new Set(Object.keys(station.facts));
  if (state.completedActions.some((action) => !cardIds.has(action.cardId))) {
    throw new Error("The OSCE session contains an unknown Guided action.");
  }
  if (state.revealedFactIds.some((id) => !factIds.has(id))) {
    throw new Error("The OSCE session contains an unknown clinical fact.");
  }
  state.remainingSeconds = Math.max(0, Math.min(station.clockSeconds, state.remainingSeconds));
  return state;
}

export async function ownedSession(db: any, sessionId: string, userId: string) {
  const { data, error } = await db
    .from("osce_ai_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();
  if (error) throw dbError(error, "This practice session couldn't be loaded.");
  if (!data) throw new AppError("This practice session was not found.", "not_found");
  return data as any;
}

export function assertRevision(session: any, expectedRevision: number) {
  if (session.revision !== expectedRevision) {
    throw new AppError(
      "This consultation changed in another request. Refresh and try again.",
      "conflict",
    );
  }
}

export async function existingInteraction(db: any, sessionId: string, requestId: string) {
  const { data } = await db
    .from("osce_ai_interactions")
    .select("*")
    .eq("session_id", sessionId)
    .eq("client_request_id", requestId)
    .maybeSingle();
  return data as any | null;
}

export async function nextSequence(db: any, sessionId: string): Promise<number> {
  const { data } = await db
    .from("osce_ai_interactions")
    .select("sequence")
    .eq("session_id", sessionId)
    .order("sequence", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.sequence ?? 0) + 1;
}

export async function reserveLlmCall(db: any, session: any, userId: string, kind: OsceAiCallKind) {
  const { data, error } = await db.rpc("reserve_osce_ai_call", {
    p_session_id: session.id,
    p_user_id: userId,
    p_call_kind: kind,
  });
  if (error) {
    const message = String(error.message);
    if (message.includes("session_call_limit")) {
      throw new AppError(
        `This attempt has reached its limit of ${SESSION_CALL_LIMIT} responses. You can continue with Guided prompts.`,
        "rate_limited",
        { retryable: false },
      );
    }
    if (message.includes("hourly_call_limit")) {
      throw new AppError(
        `You've reached the hourly practice limit (${USER_HOURLY_CALL_LIMIT} responses). Please try again later.`,
        "rate_limited",
        { retryable: false },
      );
    }
    if (message.includes("voice_hourly_limit") || message.includes("voice_daily_limit")) {
      throw new AppError(
        "You've reached the Voice limit for now. Guided and Free-form practice are still available.",
        "rate_limited",
        { retryable: false },
      );
    }
    console.error("[OSCE] reserve_osce_ai_call RPC failed", {
      sessionId: session.id,
      kind,
      code: error.code,
      message: error.message,
    });
    throw dbError(error, "Your practice limit could not be checked. Please try again.");
  }
  session.llm_call_count = data;
}

export async function acquireRequestLock(
  db: any,
  session: any,
  userId: string,
  requestId: string,
  expectedRevision: number,
) {
  if (session.inflight_request_id && session.inflight_request_id !== requestId) {
    const lockAge = Date.now() - new Date(session.updated_at).getTime();
    if (lockAge < 45_000) {
      throw new AppError("The station is already processing another request.", "conflict");
    }
  }
  const { data, error } = await db.rpc("acquire_osce_ai_request", {
    p_session_id: session.id,
    p_user_id: userId,
    p_expected_revision: expectedRevision,
    p_request_id: requestId,
  });
  if (error || !data) {
    if (error)
      console.error("[OSCE] acquire_osce_ai_request RPC failed", {
        sessionId: session.id,
        code: error.code,
        message: error.message,
      });
    throw new AppError(
      "The station changed or another request is already being saved.",
      "conflict",
    );
  }
}

export async function releaseRequestLock(
  db: any,
  sessionId: string,
  userId: string,
  requestId: string,
) {
  await db
    .from("osce_ai_sessions")
    .update({ inflight_request_id: null })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .eq("inflight_request_id", requestId);
}

export interface OsceAiMutationResult {
  sessionId: string;
  revision: number;
  state: OsceState;
}

/**
 * A commit can lose an optimistic-lock race when a slow provider call lets the
 * 45s lock reclaim fire and a retry commits the same action first. That outcome
 * is benign: return the authoritative state instead of a spurious error.
 */
export async function recoverIfCommittedElsewhere(
  db: any,
  sessionId: string,
  userId: string,
  requestId: string,
): Promise<OsceAiMutationResult | null> {
  const committed = await existingInteraction(db, sessionId, requestId);
  if (committed?.status !== "complete") return null;
  const latest = await ownedSession(db, sessionId, userId);
  const latestStation = stationForId(latest.station_id);
  return {
    sessionId: latest.id,
    revision: latest.revision,
    state: parseState(latest.engine_state, latestStation),
  };
}

export interface StoredInteraction {
  sequence: number;
  sourceMode: "guided" | "free_form" | "nudge" | "system";
  inputKind?: string | null;
  studentText?: string;
  patientResponse?: string;
  interactionRating?: string | null;
  avatarExpression?: string | null;
  matchedCardIds?: string[];
  factsDisclosed?: string[];
  objectivesSatisfied?: string[];
  objectivesPenalised?: string[];
  cuePickups?: string[];
  curveballResponseCardId?: string | null;
  evaluationReason?: string | null;
  timeCostSeconds?: number;
  elapsedSecond: number;
  status?: "complete" | "failed" | "pending";
  errorCode?: string | null;
}

export async function commitState(
  db: any,
  session: any,
  userId: string,
  requestId: string,
  state: OsceState,
  interaction: StoredInteraction,
  options: { aiUsed?: boolean; complete?: boolean } = {},
): Promise<number> {
  const { data, error } = await db.rpc("commit_osce_ai_state", {
    p_session_id: session.id,
    p_user_id: userId,
    p_expected_revision: session.revision,
    p_request_id: requestId,
    p_engine_state: state,
    p_interaction: {
      ...interaction,
      studentText: (interaction.studentText ?? "").slice(0, 1200),
      timeCostSeconds: Math.min(35, Math.max(0, interaction.timeCostSeconds ?? 0)),
    },
    p_ai_used: options.aiUsed ?? false,
    p_complete: options.complete ?? false,
    p_final_result: options.complete ? state.finalResult : null,
  });
  if (error || typeof data !== "number") {
    if (error)
      console.error("[OSCE] commit_osce_ai_state RPC failed", {
        sessionId: session.id,
        code: error.code,
        message: error.message,
      });
    throw new AppError("The consultation changed before it could be saved.", "conflict");
  }
  return data;
}

export type OsceAiResultKind = "task_evaluation" | "viva_grade" | "voice_evaluation";

export async function storeAiResult(
  db: any,
  input: {
    sessionId: string;
    userId: string;
    kind: OsceAiResultKind;
    ref: string;
    request: unknown;
    output: unknown;
  },
): Promise<void> {
  const { error } = await db.from("osce_ai_results").upsert(
    {
      session_id: input.sessionId,
      user_id: input.userId,
      kind: input.kind,
      ref: input.ref,
      input: input.request,
      output: input.output,
    },
    { onConflict: "session_id,kind,ref" },
  );
  if (error) {
    console.error("[OSCE] storing AI result failed", { kind: input.kind, message: error.message });
    throw new AppError("The marking result could not be saved. Please try again.", "unknown");
  }
}

export async function loadAiResults(
  db: any,
  sessionId: string,
  userId: string,
  kind?: OsceAiResultKind,
): Promise<Array<{ kind: OsceAiResultKind; ref: string; output: any }>> {
  let query = db
    .from("osce_ai_results")
    .select("kind,ref,output")
    .eq("session_id", sessionId)
    .eq("user_id", userId);
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query;
  if (error) throw dbError(error, "Stored marking results could not be loaded.");
  return (data ?? []) as Array<{ kind: OsceAiResultKind; ref: string; output: any }>;
}
