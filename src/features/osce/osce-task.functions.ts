// Free-form AI marking for task stations (Data Interpretation, Clinical
// Reasoning, Handover). Results are stored server-side per session so the
// final attempt record is recomputed from validated output, never from
// client-supplied marks.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { assertOsceAiAccess } from "./ai/access.server";
import { assertAcceptableStudentInput } from "./ai/guardrails.server";
import { buildTaskEvaluationPrompt, TASK_EVALUATOR_SYSTEM } from "./ai/prompts";
import {
  adminDb,
  loadAiResults,
  ownedSession,
  reserveLlmCall,
  storeAiResult,
  taskStationForId,
} from "./ai/session-store.server";
import { generateOsceJson } from "./ai/text-model.server";
import { taskEvaluationOutputSchema, validateTaskEvaluation } from "./ai/validation";
import { gradeVivaWithAi } from "./ai/viva.server";
import type { ExaminerTextGrade } from "./engine";
import { OSCE_MODES } from "./schema";
import { MAX_SECTION_TEXT, type TaskAiEvaluation } from "./task-engine";
import { AppError, dbError } from "@/lib/errors/app-error";

export const startOsceTaskSession = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z.object({ stationId: z.string().min(1).max(120), mode: z.enum(OSCE_MODES) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ sessionId: string }> => {
    assertOsceAiAccess(context, "free_form");
    const station = taskStationForId(data.stationId);
    const db = await adminDb();
    const { data: inserted, error } = await db
      .from("osce_ai_sessions")
      .insert({
        user_id: context.userId,
        station_id: station.id,
        osce_mode: data.mode,
        session_seed: Math.floor(Math.random() * 2 ** 31),
        engine_state: { kind: "task", stationId: station.id, mode: data.mode },
        station_kind: "task",
        interaction_format: "free_form",
      })
      .select("id")
      .single();
    if (error || !inserted) throw dbError(error, "The AI marking session could not start.");
    return { sessionId: inserted.id as string };
  });

export const evaluateOsceTaskAnswers = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        answers: z.record(z.string().min(1).max(60), z.string().max(MAX_SECTION_TEXT)),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<TaskAiEvaluation> => {
    assertOsceAiAccess(context, "free_form");
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    if (session.station_kind !== "task")
      throw new AppError("This is not a task-station session.", "validation");
    const station = taskStationForId(session.station_id);
    const stored = await loadAiResults(db, session.id, context.userId, "task_evaluation");
    if (stored[0]) return stored[0].output as TaskAiEvaluation;
    const sectionIds = new Set(station.sections.map((section) => section.id));
    const answers = Object.fromEntries(
      Object.entries(data.answers).filter(([id, text]) => sectionIds.has(id) && text.trim()),
    );
    const evaluationId = crypto.randomUUID();
    let evaluation: TaskAiEvaluation;
    if (!Object.keys(answers).length) {
      evaluation = validateTaskEvaluation(
        { items: [], unsafeStatements: [] },
        station,
        {},
        evaluationId,
      );
    } else {
      await reserveLlmCall(db, session, context.userId, "evaluation");
      const output = await generateOsceJson({
        system: TASK_EVALUATOR_SYSTEM,
        prompt: buildTaskEvaluationPrompt(station, answers),
        schema: taskEvaluationOutputSchema,
        temperature: 0.1,
        maxOutputTokens: 3500,
        timeoutMs: 45_000,
      });
      evaluation = validateTaskEvaluation(output, station, answers, evaluationId);
    }
    await storeAiResult(db, {
      sessionId: session.id,
      userId: context.userId,
      kind: "task_evaluation",
      ref: "task",
      request: { answers },
      output: evaluation,
    });
    return evaluation;
  });

export type OsceTaskVivaResult =
  { status: "follow_up"; followUp: string } | { status: "graded"; grade: ExaminerTextGrade };

export const gradeOsceTaskViva = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        questionId: z.string().min(1).max(120),
        answer: z.string().trim().min(1).max(1200),
        followUpPrompt: z.string().trim().max(260).nullable().default(null),
        followUpAnswer: z.string().trim().max(1200).nullable().default(null),
        allowFollowUp: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<OsceTaskVivaResult> => {
    assertOsceAiAccess(context, "free_form");
    await assertAcceptableStudentInput([data.answer, data.followUpAnswer ?? ""].filter(Boolean));
    const db = await adminDb();
    const session = await ownedSession(db, data.sessionId, context.userId);
    if (session.station_kind !== "task")
      throw new AppError("This is not a task-station session.", "validation");
    const station = taskStationForId(session.station_id);
    const question = station.examinerQuestions.find((entry) => entry.id === data.questionId);
    if (!question) throw new AppError("Unknown examiner question.", "not_found");
    const existing = (await loadAiResults(db, session.id, context.userId, "viva_grade")).find(
      (entry) => entry.ref === question.id,
    );
    if (existing) return { status: "graded", grade: existing.output as ExaminerTextGrade };
    await reserveLlmCall(db, session, context.userId, "viva");
    const result = await gradeVivaWithAi({
      stationTitle: station.title,
      stationContext: station.clinicalTruth.diagnosis,
      question,
      answer: data.answer,
      followUpPrompt: data.followUpPrompt,
      followUpAnswer: data.followUpAnswer,
      allowFollowUp: data.allowFollowUp,
      mode: session.osce_mode,
    });
    if (result.proposedFollowUp && !data.followUpPrompt) {
      return { status: "follow_up", followUp: result.proposedFollowUp };
    }
    const { proposedFollowUp: _ignored, ...grade } = result;
    await storeAiResult(db, {
      sessionId: session.id,
      userId: context.userId,
      kind: "viva_grade",
      ref: question.id,
      request: { answer: data.answer, followUpAnswer: data.followUpAnswer },
      output: grade,
    });
    return { status: "graded", grade };
  });
