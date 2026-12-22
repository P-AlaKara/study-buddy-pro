// Server-only resumable generation worker for the Exam Generator.
//
// advanceGeneration() performs ONE bounded step of the pipeline per call
// (map a chunk → generate a batch → gap-fill → finalise), persisting progress
// after each step so the job survives timeouts and resumes on reopen. All
// progress is in the DB (job.progress + exam rows); the only transient data is
// the extracted source text in job.extracted_content, which is nulled the
// moment the job reaches a terminal stage.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { generateOpenAIJson, OpenAIGenerationError } from "@/lib/openai.server";
import {
  EXAM_SYSTEM_PROMPT,
  buildCoverageMapPrompt,
  buildQuestionBatchPrompt,
  coverageMapSchema,
  questionBatchSchema,
} from "./prompts";
import {
  accountCoverage,
  applyMixToBatch,
  buildCoverageSummary,
  buildObjectiveRecords,
  chunkUnitsByChars,
  countByType,
  dedupeQuestions,
  estimateProgressPercent,
  exactShortfall,
  finalizeCustomStatuses,
  finalizeStatuses,
  generalRemaining,
  maxTopUpRounds,
  mergeCoverageMaps,
  normalizeGeneratedQuestion,
  planCustomBatches,
  planGapFillItems,
  planGenerationBatches,
  planObjectiveSlots,
  planTopUpItems,
  selectRelevantUnits,
  slotDemand,
  spreadRank,
  type ObjectiveRecord,
  type PlanItem,
  type QuestionRecord,
  type SlotSpec,
  type SourceUnit,
} from "./pipeline";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  enabledTypes,
  exactCounts,
  exactTotal,
  generalTypes,
  readStoredMix,
  type QuestionMix,
} from "./question-mix";
import type { ObjectiveForPrompt } from "./prompts";
import type { GenerationProgress, JobStage, QuestionType } from "./types";
import { AppError, dbError } from "@/lib/errors/app-error";
import { classifyServerError, userMessage } from "@/lib/errors/classify";
import { logError } from "@/lib/errors/log";
import { redactText } from "@/lib/errors/redact";

const STALE_LOCK_MS = 120_000;
const MAX_ATTEMPTS = 6;
const MAX_AUDIT_BATCHES = 3;
/** Custom mixes: stop topping up after this many rounds in a row add nothing. */
const MAX_TOPUP_STALLS = 2;
/** Custom mixes: existing stems shown to the model so it doesn't repeat them. */
const MAX_AVOID_STEMS = 30;
const AVOID_STEM_CHARS = 180;

/** "40 of type mcq and 10 of type short", for the coverage-map prompt; null without exact counts. */
function describeExactRequest(mix: QuestionMix): { total: number; description: string } | null {
  const total = exactTotal(mix);
  if (total === 0) return null;
  const counts = exactCounts(mix);
  const parts = QUESTION_TYPES.filter((t) => counts[t] > 0).map(
    (t) => `${counts[t]} question(s) of type ${t}`,
  );
  return { total, description: parts.join(" and ") };
}

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Read every row of a query in 1000-row pages so large exams are never capped. */
async function selectAll(builder: () => any): Promise<any[]> {
  const out: any[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await builder().range(from, from + pageSize - 1);
    if (error) throw dbError(error);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < pageSize) break;
  }
  return out;
}

function toProgress(stage: JobStage, p: any): GenerationProgress {
  const objectivesTotal = p.objectivesTotal ?? 0;
  const objectivesCovered = p.objectivesCovered ?? 0;
  const questionsGenerated = p.questionsGenerated ?? 0;
  return {
    stage,
    percent:
      typeof p.percent === "number"
        ? p.percent
        : estimateProgressPercent(stage, {
            objectivesTotal,
            objectivesCovered,
            questionsGenerated,
          }),
    message: p.message ?? "",
    filesProcessed: p.filesProcessed ?? 0,
    totalFiles: p.totalFiles ?? 0,
    unitCount: p.unitCount ?? 0,
    objectivesTotal,
    objectivesCovered,
    questionsGenerated,
    topicChips: p.topicChips ?? [],
    warnings: p.warnings ?? [],
  };
}

/** Read the current progress snapshot without advancing the job. */
export async function readGenerationProgress(
  examId: string,
  studentId: string,
): Promise<GenerationProgress> {
  const db = await adminDb();
  const { data: job, error } = await db
    .from("exam_generation_jobs")
    .select("stage,progress")
    .eq("exam_id", examId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw dbError(error);
  if (!job) throw new AppError("This exam’s generation job was not found.", "not_found");
  return toProgress(job.stage as JobStage, job.progress ?? {});
}

/**
 * Advance the generation job for `examId` by one step. Ownership is enforced by
 * `studentId`. Returns the current progress; never throws for a terminal job.
 */
export async function advanceGeneration(
  examId: string,
  studentId: string,
): Promise<GenerationProgress> {
  const db = await adminDb();

  // Load the job (scoped to the owner) with its transient extracted content.
  const { data: job, error } = await db
    .from("exam_generation_jobs")
    .select("*")
    .eq("exam_id", examId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw dbError(error);
  if (!job) throw new AppError("This exam’s generation job was not found.", "not_found");

  const stage = job.stage as JobStage;
  const progress = (job.progress ?? {}) as any;

  if (stage === "done" || stage === "failed" || stage === "cancelled") {
    return toProgress(stage, progress);
  }

  // Acquire a lock so a second poll doesn't run the same step concurrently.
  const staleIso = new Date(Date.now() - STALE_LOCK_MS).toISOString();
  const { data: locked } = await db
    .from("exam_generation_jobs")
    .update({ locked_at: new Date().toISOString() })
    .eq("id", job.id)
    .or(`locked_at.is.null,locked_at.lt.${staleIso}`)
    .select("id")
    .maybeSingle();
  if (!locked) return toProgress(stage, progress); // another worker holds the lock

  const units = (job.extracted_content ?? []) as SourceUnit[];

  try {
    const result = await runStep(db, job, stage, progress, units);
    await db
      .from("exam_generation_jobs")
      .update({ stage: result.stage, progress: result.progress, locked_at: null, last_error: null })
      .eq("id", job.id);
    if (result.extractedContentCleared) {
      await db.from("exam_generation_jobs").update({ extracted_content: null }).eq("id", job.id);
    }
    return toProgress(result.stage, result.progress);
  } catch (err) {
    const attempts = (job.attempts ?? 0) + 1;
    // Internal (scrubbed, kept on the job row for diagnosis) vs. what the
    // student sees on the exam page.
    const reason = redactText(err instanceof Error ? err.message : String(err), 500);
    const shown = userMessage(
      classifyServerError(err),
      "We couldn't generate your exam. Please try again.",
    );
    const retriable = err instanceof OpenAIGenerationError && err.code !== "unconfigured";

    if (attempts >= MAX_ATTEMPTS || !retriable) {
      logError({ scope: "Exam generation: giving up", error: err, context: { examId, attempts } });
      // Give up: preserve whatever questions already exist (partial) or fail.
      return await finalizeFailure(db, examId, reason, shown, progress);
    }
    await db
      .from("exam_generation_jobs")
      .update({ attempts, last_error: reason, locked_at: null })
      .eq("id", job.id);
    throw err instanceof OpenAIGenerationError
      ? err
      : new AppError("A generation step failed. It will retry.", "ai_unavailable", { cause: err });
  }
}

interface StepResult {
  stage: JobStage;
  progress: any;
  extractedContentCleared?: boolean;
}

async function runStep(
  db: any,
  job: any,
  stage: JobStage,
  progress: any,
  units: SourceUnit[],
): Promise<StepResult> {
  if (stage === "extracting" || stage === "mapping") {
    return mapStep(db, job, progress, units);
  }
  if (stage === "generating") {
    return generateStep(db, job, progress, units);
  }
  if (stage === "auditing") {
    return auditStep(db, job, progress, units);
  }
  return { stage, progress };
}

// --- Stage: coverage mapping (one source chunk per step) -------------------
async function mapStep(db: any, job: any, progress: any, units: SourceUnit[]): Promise<StepResult> {
  const chunks = chunkUnitsByChars(units);
  if (!progress.mapChunks) {
    progress.mapChunks = { total: chunks.length, done: 0 };
    progress.partialMaps = [];
    progress.filesProcessed = progress.totalFiles ?? 0;
    progress.message = "Mapping your material…";
  }
  const index = progress.mapChunks.done as number;
  const chunk = chunks[index] ?? [];
  // null = the default mix (every type, sized by the system): the original path.
  const mix = readStoredMix(progress.questionMix);

  const map = await generateOpenAIJson({
    system: EXAM_SYSTEM_PROMPT,
    prompt: buildCoverageMapPrompt(
      chunk,
      (progress.focusAreas as string | null) ?? null,
      mix ? describeExactRequest(mix) : null,
    ),
    schema: coverageMapSchema,
    schemaName: "coverage_map",
    role: "generation",
    maxTokens: 8000,
  });
  progress.partialMaps.push(map);
  progress.mapChunks.done = index + 1;
  progress.percent = estimateProgressPercent("mapping", progress);

  if (progress.mapChunks.done < progress.mapChunks.total) {
    return { stage: "mapping", progress };
  }

  // All chunks mapped → materialise objectives + plan generation.
  const merged = mergeCoverageMaps(progress.partialMaps);
  const objectives = buildObjectiveRecords(merged);
  if (objectives.length === 0) {
    throw new OpenAIGenerationError(
      "No testable learning objectives could be identified in the uploaded material.",
      "invalid_output",
    );
  }
  const rows = objectives.map((o) => ({
    exam_id: job.exam_id,
    topic: o.topic,
    subtopic: o.subtopic,
    objective: o.objective,
    bloom: o.bloom,
    status: "pending",
    target_questions: o.targetQuestions,
    source_ref: o.sourceRef,
    position: o.position,
  }));
  const { error } = await db.from("exam_objectives").insert(rows);
  if (error) throw dbError(error);

  const topicChips = [...new Set(objectives.map((o) => o.topic))].slice(0, 12);
  progress.objectivesTotal = objectives.length;
  // Default mix: objective indexes per batch. Custom mix: PlanItems per batch.
  progress.batchPlan = mix
    ? planCustomBatches(planObjectiveSlots(objectives, mix))
    : planGenerationBatches(objectives);
  progress.batchCursor = 0;
  progress.questionsGenerated = 0;
  progress.objectivesCovered = 0;
  progress.topicChips = topicChips;
  progress.message = "Generating questions…";
  delete progress.partialMaps;
  progress.percent = estimateProgressPercent("generating", progress);
  return { stage: "generating", progress };
}

async function loadObjectives(
  db: any,
  examId: string,
): Promise<(ObjectiveRecord & { id: string })[]> {
  const rows = await selectAll(() =>
    db
      .from("exam_objectives")
      .select("id,topic,subtopic,objective,bloom,target_questions,source_ref,position")
      .eq("exam_id", examId)
      .order("position"),
  );
  return rows.map((r: any) => ({
    id: r.id,
    topic: r.topic,
    subtopic: r.subtopic,
    objective: r.objective,
    bloom: r.bloom,
    targetQuestions: r.target_questions,
    sourceRef: r.source_ref,
    position: r.position,
  }));
}

async function loadExistingQuestions(
  db: any,
  examId: string,
): Promise<{
  hashes: Set<string>;
  stems: string[];
  count: number;
  rows: { question_text: string | null; objective_id: string | null; type: QuestionType }[];
}> {
  const rows = await selectAll(() =>
    db
      .from("exam_questions")
      .select("question_text,dedup_hash,objective_id,type")
      .eq("exam_id", examId)
      .order("position"),
  );
  const hashes = new Set<string>();
  const stems: string[] = [];
  for (const r of rows) {
    if (r.dedup_hash) hashes.add(r.dedup_hash);
    if (r.question_text) stems.push(r.question_text);
  }
  return { hashes, stems, count: rows.length, rows };
}

/** A batch under a custom question mix: what to write per objective, and the rules. */
interface CustomBatch {
  items: PlanItem[];
  mix: QuestionMix;
}

async function generateBatchForObjectives(
  db: any,
  job: any,
  objectives: (ObjectiveRecord & { id: string })[],
  objectiveIdxs: number[],
  units: SourceUnit[],
  startPosition: number,
  custom?: CustomBatch,
): Promise<number> {
  let idxs = objectiveIdxs;
  let promptObjectives: ObjectiveForPrompt[];
  let avoid: string[] | undefined;
  if (custom) {
    // Sum the batch's items per objective (an objective can appear only once
    // per batch today, but adding is safe either way).
    const byObjective = new Map<number, SlotSpec>();
    for (const item of custom.items) {
      if (!objectives[item.objective]) continue;
      const spec = byObjective.get(item.objective) ?? { general: 0, mcq: 0, short: 0, long: 0 };
      spec.general += item.general;
      spec.mcq += item.mcq;
      spec.short += item.short;
      spec.long += item.long;
      byObjective.set(item.objective, spec);
    }
    idxs = [...byObjective.keys()];
    promptObjectives = idxs.map((i) => {
      const spec = byObjective.get(i)!;
      return {
        index: i,
        topic: objectives[i]!.topic,
        subtopic: objectives[i]!.subtopic,
        objective: objectives[i]!.objective,
        bloom: objectives[i]!.bloom,
        target: spec.general,
        exact: { mcq: spec.mcq, short: spec.short, long: spec.long },
      };
    });
    // Several calls can target the same objective (large exact counts, gap
    // fill, top-ups); showing what's already written keeps them from repeating.
    const ids = new Set(idxs.map((i) => objectives[i]!.id));
    const before = await loadExistingQuestions(db, job.exam_id);
    avoid = before.rows
      .filter((r) => r.objective_id && ids.has(r.objective_id) && r.question_text)
      .slice(-MAX_AVOID_STEMS)
      .map((r) => r.question_text!.replace(/\s+/g, " ").trim().slice(0, AVOID_STEM_CHARS));
  } else {
    promptObjectives = idxs.map((i) => ({
      index: i,
      topic: objectives[i]!.topic,
      subtopic: objectives[i]!.subtopic,
      objective: objectives[i]!.objective,
      bloom: objectives[i]!.bloom,
      target: objectives[i]!.targetQuestions,
    }));
  }
  if (idxs.length === 0) return 0;
  const batchObjectives = idxs.map((i) => objectives[i]!);
  const excerptUnits = selectRelevantUnits(batchObjectives, units);
  const sourceExcerpt = excerptUnits
    .map((u) => `[${u.document} · ${u.unitKind} ${u.unit}]\n${u.text}`)
    .join("\n\n");

  const out = await generateOpenAIJson({
    system: EXAM_SYSTEM_PROMPT,
    prompt: custom
      ? buildQuestionBatchPrompt({
          objectives: promptObjectives,
          sourceExcerpt,
          types: { allowed: enabledTypes(custom.mix), general: generalTypes(custom.mix) },
          avoid,
        })
      : buildQuestionBatchPrompt({ objectives: promptObjectives, sourceExcerpt }),
    schema: questionBatchSchema,
    schemaName: "question_batch",
    role: "generation",
    maxTokens: 12000,
  });

  const allowed = custom ? new Set(enabledTypes(custom.mix)) : null;
  const records: QuestionRecord[] = [];
  for (const gen of out.questions) {
    const objective = objectives[gen.objective_index] ?? null;
    const record = normalizeGeneratedQuestion(gen, objective);
    // A type the student turned off is dropped before de-duplication, so it
    // can't crowd out an allowed question that resembles it.
    if (record && (!allowed || allowed.has(record.type))) records.push(record);
  }
  if (records.length === 0) return 0;

  // Dedupe against everything already stored for this exam.
  const existing = await loadExistingQuestions(db, job.exam_id);
  const { kept: unique } = dedupeQuestions(records, existing.hashes, existing.stems);
  // Custom mix: hold each type to the counts the student asked for.
  const kept = custom
    ? applyMixToBatch(unique, custom.items, custom.mix, countByType(existing.rows))
    : unique;
  if (kept.length === 0) return 0;

  const rows = kept.map((r, i) => {
    const objective = r.objectiveIndex != null ? objectives[r.objectiveIndex] : null;
    return {
      exam_id: job.exam_id,
      objective_id: objective?.id ?? null,
      type: r.type,
      question_text: r.questionText,
      options: r.options,
      correct_option: r.correctOption,
      option_explanations: r.optionExplanations,
      model_answer: r.modelAnswer,
      explanation: r.explanation,
      rubric: r.rubric,
      topic: r.topic,
      subtopic: r.subtopic,
      difficulty: r.difficulty,
      bloom: r.bloom,
      source_document: objective?.sourceRef
        ? (objective.sourceRef.split("·")[0]?.trim() ?? null)
        : null,
      source_ref: r.sourceRef,
      position: startPosition + i,
      dedup_hash: r.dedupHash,
    };
  });
  const { error } = await db.from("exam_questions").insert(rows);
  if (error) throw dbError(error);
  return kept.length;
}

// --- Stage: generation (one batch per step) --------------------------------
async function generateStep(
  db: any,
  job: any,
  progress: any,
  units: SourceUnit[],
): Promise<StepResult> {
  const batchPlan: unknown[] = progress.batchPlan ?? [];
  const cursor: number = progress.batchCursor ?? 0;
  if (cursor >= batchPlan.length) {
    progress.message = "Checking coverage…";
    progress.percent = estimateProgressPercent("auditing", progress);
    return { stage: "auditing", progress };
  }

  const mix = readStoredMix(progress.questionMix);
  const objectives = await loadObjectives(db, job.exam_id);
  const existing = await loadExistingQuestions(db, job.exam_id);
  const added = mix
    ? await generateBatchForObjectives(db, job, objectives, [], units, existing.count, {
        items: batchPlan[cursor] as PlanItem[],
        mix,
      })
    : await generateBatchForObjectives(
        db,
        job,
        objectives,
        batchPlan[cursor] as number[],
        units,
        existing.count,
      );

  progress.questionsGenerated = (progress.questionsGenerated ?? 0) + added;
  progress.batchCursor = cursor + 1;
  // A custom plan can skip objectives (or visit one several times), so its
  // progress is the share of batches done rather than ~5 objectives a batch.
  progress.objectivesCovered = mix
    ? Math.round(((progress.objectivesTotal ?? 0) * (cursor + 1)) / batchPlan.length)
    : Math.min(progress.objectivesTotal ?? 0, (cursor + 1) * 5);
  progress.message = `Generating questions… (${progress.questionsGenerated} so far)`;
  progress.percent = estimateProgressPercent("generating", progress);

  if (progress.batchCursor >= batchPlan.length) {
    progress.message = "Checking coverage…";
    return { stage: "auditing", progress };
  }
  return { stage: "generating", progress };
}

// --- Stage: audit + gap-fill + finalise ------------------------------------
async function auditStep(
  db: any,
  job: any,
  progress: any,
  units: SourceUnit[],
): Promise<StepResult> {
  const mix = readStoredMix(progress.questionMix);
  if (mix) return customAuditStep(db, job, progress, units, mix);

  const objectives = await loadObjectives(db, job.exam_id);
  const questionRows = await selectAll(() =>
    db.from("exam_questions").select("objective_id").eq("exam_id", job.exam_id).order("position"),
  );
  const idToIndex = new Map(objectives.map((o, i) => [o.id, i]));
  const indexes = questionRows.map((q: any) =>
    q.objective_id ? (idToIndex.get(q.objective_id) ?? null) : null,
  );

  const { uncovered } = accountCoverage(objectives, indexes);
  const auditBatches: number = progress.auditBatches ?? 0;

  if (uncovered.length > 0 && auditBatches < MAX_AUDIT_BATCHES) {
    const batch = uncovered.slice(0, 6);
    const added = await generateBatchForObjectives(
      db,
      job,
      objectives,
      batch,
      units,
      questionRows.length,
    );
    progress.questionsGenerated = (progress.questionsGenerated ?? questionRows.length) + added;
    progress.auditBatches = auditBatches + 1;
    progress.message = "Filling coverage gaps…";
    progress.percent = estimateProgressPercent("auditing", progress);
    // Stay in auditing: re-check on the next step.
    return { stage: "auditing", progress };
  }

  // Finalise.
  return finalize(db, job, objectives, progress);
}

/**
 * Audit under a custom mix, one AI call per step: first re-ask objectives that
 * were meant to get questions and have none (as the default audit does), then
 * top up any exact count the exam is still short of, then finalise.
 */
async function customAuditStep(
  db: any,
  job: any,
  progress: any,
  units: SourceUnit[],
  mix: QuestionMix,
): Promise<StepResult> {
  const objectives = await loadObjectives(db, job.exam_id);
  const questionRows = await selectAll(() =>
    db
      .from("exam_questions")
      .select("objective_id,type")
      .eq("exam_id", job.exam_id)
      .order("position"),
  );
  const idToIndex = new Map(objectives.map((o, i) => [o.id, i]));
  const counts = objectives.map(() => 0);
  for (const q of questionRows) {
    const i = q.objective_id ? idToIndex.get(q.objective_id) : undefined;
    if (i != null) counts[i]! += 1;
  }
  const have = countByType(questionRows);
  const shortfall = exactShortfall(mix, have);
  const plan = planObjectiveSlots(objectives, mix);

  const auditBatches: number = progress.auditBatches ?? 0;
  if (auditBatches < MAX_AUDIT_BATCHES) {
    const items = planGapFillItems(plan, counts, shortfall, generalRemaining(mix, have));
    if (items.length > 0) {
      const added = await generateBatchForObjectives(
        db,
        job,
        objectives,
        [],
        units,
        questionRows.length,
        { items, mix },
      );
      progress.questionsGenerated = (progress.questionsGenerated ?? questionRows.length) + added;
      progress.auditBatches = auditBatches + 1;
      progress.message = "Filling coverage gaps…";
      progress.percent = estimateProgressPercent("auditing", progress);
      return { stage: "auditing", progress };
    }
  }

  const missing = shortfall.mcq + shortfall.short + shortfall.long;
  const rounds: number = progress.topUpRounds ?? 0;
  const stalls: number = progress.topUpStalls ?? 0;
  if (missing > 0 && rounds < maxTopUpRounds(exactTotal(mix)) && stalls < MAX_TOPUP_STALLS) {
    const requested: number[] =
      Array.isArray(progress.topUpRequested) && progress.topUpRequested.length === objectives.length
        ? progress.topUpRequested
        : objectives.map(() => 0);
    const items = planTopUpItems(
      objectives.map((o) => Math.max(1, o.targetQuestions)),
      spreadRank(objectives),
      counts.map((c, i) => c + (requested[i] ?? 0)),
      shortfall,
    );
    if (items.length > 0) {
      const added = await generateBatchForObjectives(
        db,
        job,
        objectives,
        [],
        units,
        questionRows.length,
        { items, mix },
      );
      for (const item of items) requested[item.objective]! += slotDemand(item);
      progress.topUpRequested = requested;
      progress.topUpRounds = rounds + 1;
      progress.topUpStalls = added > 0 ? 0 : stalls + 1;
      progress.questionsGenerated = (progress.questionsGenerated ?? questionRows.length) + added;
      progress.message = `Writing ${missing} more question${missing === 1 ? "" : "s"}…`;
      progress.percent = estimateProgressPercent("auditing", progress);
      return { stage: "auditing", progress };
    }
  }

  return finalize(db, job, objectives, progress, mix);
}

async function finalize(
  db: any,
  job: any,
  objectives: (ObjectiveRecord & { id: string })[],
  progress: any,
  mix: QuestionMix | null = null,
): Promise<StepResult> {
  const questionRows = await selectAll(() =>
    db
      .from("exam_questions")
      .select("id,type,objective_id,topic")
      .eq("exam_id", job.exam_id)
      .order("position"),
  );
  const idToIndex = new Map(objectives.map((o, i) => [o.id, i]));
  const indexes = questionRows.map((q: any) =>
    q.objective_id ? (idToIndex.get(q.objective_id) ?? null) : null,
  );
  const statuses = mix
    ? finalizeCustomStatuses(planObjectiveSlots(objectives, mix), indexes)
    : finalizeStatuses(objectives, indexes);

  // Persist objective statuses grouped by value (few updates).
  const byStatus = new Map<string, string[]>();
  objectives.forEach((o, i) => {
    const s = statuses[i]!;
    const list = byStatus.get(s) ?? [];
    list.push(o.id);
    byStatus.set(s, list);
  });
  for (const [status, ids] of byStatus) {
    if (ids.length) await db.from("exam_objectives").update({ status }).in("id", ids);
  }

  const warnings: string[] = [...(progress.warnings ?? [])];
  const unassessable = statuses.filter((s) => s === "unassessable").length;
  if (unassessable > 0) {
    warnings.push(
      `${unassessable} learning objective${unassessable === 1 ? "" : "s"} could not be assessed from the material and ${unassessable === 1 ? "is" : "are"} flagged for manual review.`,
    );
  }
  let shortBy = 0;
  if (mix) {
    const have = countByType(questionRows);
    const want = exactCounts(mix);
    const shortfall = exactShortfall(mix, have);
    for (const t of QUESTION_TYPES) {
      if (shortfall[t] === 0) continue;
      shortBy += shortfall[t];
      const name = QUESTION_TYPE_LABELS[t].plural;
      warnings.push(
        have[t] === 0
          ? `None of the ${want[t]} ${name} you asked for could be written from your notes.`
          : `Only ${have[t]} of the ${want[t]} ${name} you asked for could be written. Your notes didn’t support more distinct questions of that type.`,
      );
    }
    const left = statuses.filter((s) => s === "pending").length;
    if (left > 0) {
      warnings.push(
        `${left} of the ${objectives.length} learning objectives in your notes ${left === 1 ? "isn’t" : "aren’t"} tested, because of the question counts you chose. Set the counts to General to cover all of your material.`,
      );
    }
  }
  const coverage = buildCoverageSummary(
    objectives.map((o, i) => ({ topic: o.topic, status: statuses[i]! })),
    questionRows.map((q: any) => ({ type: q.type })),
    warnings,
  );
  const questionCount = questionRows.length;
  const examStatus =
    questionCount === 0 ? "failed" : unassessable > 0 || shortBy > 0 ? "partial" : "ready";

  await db
    .from("exams")
    .update({
      status: examStatus,
      question_count: questionCount,
      coverage_summary: coverage,
      generation_error:
        questionCount === 0 ? "No questions could be generated from the material." : null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", job.exam_id);

  progress.percent = 100;
  progress.message = questionCount === 0 ? "Generation failed." : "Exam ready.";
  progress.objectivesCovered = coverage.objectives.covered + coverage.objectives.partial;
  progress.warnings = warnings;
  return {
    stage: questionCount === 0 ? "failed" : "done",
    progress,
    extractedContentCleared: true,
  };
}

async function finalizeFailure(
  db: any,
  examId: string,
  reason: string,
  shownReason: string,
  progress: any,
): Promise<GenerationProgress> {
  const countRes = await db
    .from("exam_questions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", examId);
  const count = countRes.count ?? 0;
  const examStatus = count > 0 ? "partial" : "failed";

  await db
    .from("exams")
    .update({
      status: examStatus,
      question_count: count,
      generation_error:
        count > 0
          ? "Generation stopped early, but your questions were saved. You can retry to add more."
          : shownReason,
      completed_at: new Date().toISOString(),
    })
    .eq("id", examId);
  await db
    .from("exam_generation_jobs")
    .update({
      stage: count > 0 ? "done" : "failed",
      extracted_content: null,
      locked_at: null,
      last_error: reason,
    })
    .eq("exam_id", examId);

  progress.percent = count > 0 ? 100 : 0;
  progress.message = count > 0 ? "Finished with some gaps." : "Generation failed.";
  return toProgress(count > 0 ? "done" : "failed", progress);
}
