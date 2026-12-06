/* eslint-disable @typescript-eslint/no-explicit-any */
// Live-voice consultation server functions (History Taking and Communication &
// Counselling). The browser's WebRTC offer is exchanged server-side so no API
// credential reaches the client; the spoken transcript is assessed afterwards
// against the station's authored checklist with verified evidence quotes.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { assertOsceAiAccess } from "./ai/access.server";
import {
  buildHintPrompt,
  buildVoiceEvaluationPrompt,
  buildVoicePatientInstructions,
  HINT_SYSTEM,
  VOICE_EVALUATOR_SYSTEM,
} from "./ai/prompts";
import { createRealtimeCall, hangupRealtimeCall } from "./ai/realtime.server";
import {
  acquireRequestLock,
  adminDb,
  assertRevision,
  commitState,
  existingInteraction,
  nextSequence,
  ownedSession,
  parseState,
  recoverIfCommittedElsewhere,
  releaseRequestLock,
  reserveLlmCall,
  stationForId,
  storeAiResult,
  type OsceAiMutationResult,
} from "./ai/session-store.server";
import { generateOsceJson } from "./ai/text-model.server";
import { validateVoiceEvaluation, voiceEvaluationOutputSchema } from "./ai/validation";
import { applyVoiceEvaluation, requestContextualNudge, type VoiceTranscriptTurn } from "./engine";
import { AppError } from "@/lib/errors/app-error";

const transcriptSchema = z
  .array(
    z.object({
      turn: z.number().int().min(0).max(10_000),
      speaker: z.enum(["student", "patient"]),
      text: z.string().trim().min(1).max(1500),
      atSecond: z.number().min(0).max(7200),
    }),
  )
  .max(200)
  .refine((turns) => turns.reduce((sum, turn) => sum + turn.text.length, 0) <= 60_000, {
    message: "The transcript is too long.",
  });

async function hangupOtherCalls(db: any, userId: string, keepSessionId: string | null) {
  const { data } = await db
    .from("osce_ai_sessions")
    .select("id,voice_call_id")
    .eq("user_id", userId)
    .not("voice_call_id", "is", null);
  for (const row of (data ?? []) as Array<{ id: string; voice_call_id: string }>) {
    if (row.id === keepSessionId) continue;
    await hangupRealtimeCall(row.voice_call_id);
    await db.from("osce_ai_sessions").update({ voice_call_id: null }).eq("id", row.id);
  }
}

/**
 * Connect (or reconnect) the live patient. Each call is counted against the
 * per-session, hourly and voice limits; any other live call this account has
 * open is hung up so only one consultation can be connected at a time.
 */
export const createOsceVoiceCall = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        sdp: z.string().min(20).max(20_000),
        resumeTranscript: transcriptSchema.default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ sdp: string; model: string }> => {
    assertOsceAiAccess(context, "voice");
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    if (session.interaction_format !== "voice")
      throw new AppError("This station is not a voice station.", "validation");
    const station = stationForId(session.station_id);
    const state = parseState(session.engine_state, station);
    if (state.phase !== "room" || state.status !== "active") {
      throw new AppError("The consultation has already ended.", "conflict");
    }
    await reserveLlmCall(db, session, context.userId, "voice");
    await hangupOtherCalls(db, context.userId, null);
    const call = await createRealtimeCall({
      sdp: data.sdp,
      instructions: buildVoicePatientInstructions(station, data.resumeTranscript),
      voice: station.voice.voice,
    });
    await db
      .from("osce_ai_sessions")
      .update({
        voice_call_id: call.callId,
        voice_started_at: new Date().toISOString(),
        ai_used: true,
      })
      .eq("id", session.id)
      .eq("user_id", context.userId);
    return { sdp: call.sdp, model: call.model };
  });

export const endOsceVoiceCall = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    await hangupRealtimeCall(session.voice_call_id);
    await db
      .from("osce_ai_sessions")
      .update({ voice_call_id: null })
      .eq("id", session.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

const hintOutputSchema = z.object({ nudge: z.string().trim().min(1).max(240) });

/**
 * A Practice hint (or Learn coach tip) during a live-voice consultation. The
 * spoken transcript is only assessed when the consultation ends, so the hint is
 * written from the transcript so far. If the hint can't be generated nothing
 * is recorded, so the student's allowance is not used.
 */
export const requestOsceVoiceHint = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        expectedRevision: z.number().int().nonnegative(),
        clientRequestId: z.string().uuid(),
        elapsedSecond: z.number().int().nonnegative(),
        transcript: transcriptSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<OsceAiMutationResult> => {
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    if (session.interaction_format !== "voice")
      throw new AppError("This station is not a voice station.", "validation");
    const station = stationForId(session.station_id);
    const duplicate = await existingInteraction(db, session.id, data.clientRequestId);
    if (duplicate?.status === "complete") {
      return {
        sessionId: session.id,
        revision: session.revision,
        state: parseState(session.engine_state, station),
      };
    }
    assertRevision(session, data.expectedRevision);
    await acquireRequestLock(
      db,
      session,
      context.userId,
      data.clientRequestId,
      data.expectedRevision,
    );
    try {
      const current = parseState(session.engine_state, station);
      if (current.mode === "exam")
        throw new AppError("Hints are not available in Exam mode.", "validation");
      if (current.phase !== "room")
        throw new AppError("The consultation has already ended.", "conflict");
      if (!station.nudges[current.nudgesUsed.length]) {
        throw new AppError("No hints remaining for this attempt.", "conflict");
      }
      // Nothing is scored until the consultation ends, so every item is open;
      // follow the model consultation order so the model sees a sensible sequence.
      const order = station.modelRun.flatMap(
        (step) => station.cards.find((card) => card.id === step.cardId)?.satisfies ?? [],
      );
      const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
      const openItems = [...station.checklist]
        .sort((left, right) => rank(left.id) - rank(right.id))
        .map((item) => item.label);
      await reserveLlmCall(db, session, context.userId, "nudge");
      const generated = await generateOsceJson({
        system: HINT_SYSTEM,
        prompt: buildHintPrompt({
          station,
          studentTurns: data.transcript
            .filter((turn) => turn.speaker === "student")
            .map((turn) => turn.text),
          suggested: null,
          openItems,
        }),
        schema: hintOutputSchema,
        temperature: 0.2,
        maxOutputTokens: 180,
      });
      const atSecond = Math.min(station.clockSeconds, data.elapsedSecond);
      const state = requestContextualNudge(current, station, generated.nudge, { atSecond });
      const nudge = state.nudgesUsed.at(-1)!;
      const sequence = duplicate?.sequence ?? (await nextSequence(db, session.id));
      const revision = await commitState(db, session, context.userId, data.clientRequestId, state, {
        sequence,
        sourceMode: "nudge",
        studentText: nudge.text,
        elapsedSecond: atSecond,
      });
      return { sessionId: session.id, revision, state };
    } catch (error) {
      const recovered = await recoverIfCommittedElsewhere(
        db,
        session.id,
        context.userId,
        data.clientRequestId,
      );
      if (recovered) return recovered;
      await releaseRequestLock(db, session.id, context.userId, data.clientRequestId);
      throw error;
    }
  });

/**
 * Assess the spoken consultation. Called when the task ends (or when the
 * student switches to Guided mid-station, with endConsultation=false).
 */
export const submitOsceVoiceConsultation = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        expectedRevision: z.number().int().nonnegative(),
        clientRequestId: z.string().uuid(),
        elapsedSecond: z.number().int().nonnegative(),
        transcript: transcriptSchema,
        endConsultation: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<OsceAiMutationResult> => {
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    const station = stationForId(session.station_id);
    const duplicate = await existingInteraction(db, session.id, data.clientRequestId);
    if (duplicate?.status === "complete") {
      return {
        sessionId: session.id,
        revision: session.revision,
        state: parseState(session.engine_state, station),
      };
    }
    assertRevision(session, data.expectedRevision);
    await acquireRequestLock(
      db,
      session,
      context.userId,
      data.clientRequestId,
      data.expectedRevision,
    );
    try {
      const current = parseState(session.engine_state, station);
      if (current.phase !== "room") {
        await releaseRequestLock(db, session.id, context.userId, data.clientRequestId);
        return { sessionId: session.id, revision: session.revision, state: current };
      }
      const transcript: VoiceTranscriptTurn[] = [...data.transcript].sort(
        (left, right) => left.turn - right.turn,
      );
      const evaluationId = data.clientRequestId;
      const elapsedSeconds = Math.min(station.clockSeconds, data.elapsedSecond);
      let evaluation;
      if (transcript.some((turn) => turn.speaker === "student")) {
        await reserveLlmCall(db, session, context.userId, "evaluation");
        const output = await generateOsceJson({
          system: VOICE_EVALUATOR_SYSTEM,
          prompt: buildVoiceEvaluationPrompt(station, transcript),
          schema: voiceEvaluationOutputSchema,
          temperature: 0.1,
          maxOutputTokens: 4000,
          timeoutMs: 45_000,
        });
        evaluation = validateVoiceEvaluation(output, station, transcript, {
          evaluationId,
          elapsedSeconds,
          endConsultation: data.endConsultation,
        });
      } else {
        evaluation = validateVoiceEvaluation(
          {
            awards: [],
            penalties: [],
            turnRatings: [],
            factsDisclosed: [],
            matchedCardIds: [],
            cues: [],
            curveball: { askedAtTurn: null, responseCardId: null },
          },
          station,
          transcript,
          { evaluationId, elapsedSeconds, endConsultation: data.endConsultation },
        );
      }
      await storeAiResult(db, {
        sessionId: session.id,
        userId: context.userId,
        kind: "voice_evaluation",
        ref: evaluationId,
        request: { transcriptTurns: transcript.length, elapsedSeconds },
        output: evaluation,
      });
      const state = applyVoiceEvaluation(current, station, evaluation);
      const sequence = duplicate?.sequence ?? (await nextSequence(db, session.id));
      const revision = await commitState(
        db,
        session,
        context.userId,
        data.clientRequestId,
        state,
        {
          sequence,
          sourceMode: "system",
          studentText: `Voice consultation assessed (${transcript.length} transcript turns)`,
          elapsedSecond: elapsedSeconds,
        },
        { aiUsed: true },
      );
      if (data.endConsultation) {
        await hangupRealtimeCall(session.voice_call_id);
        await db.from("osce_ai_sessions").update({ voice_call_id: null }).eq("id", session.id);
      }
      return { sessionId: session.id, revision, state };
    } catch (error) {
      const recovered = await recoverIfCommittedElsewhere(
        db,
        session.id,
        context.userId,
        data.clientRequestId,
      );
      if (recovered) return recovered;
      await releaseRequestLock(db, session.id, context.userId, data.clientRequestId);
      throw error;
    }
  });
