// Pure, deterministic orchestration logic for the Exam Generator. No I/O, no
// AI, no server imports — everything here is unit-tested in scripts/test-exams.ts.
import type {
  CoverageSummary,
  CoverageTopic,
  ExamOption,
  ObjectiveStatus,
  QuestionType,
  ResultsSummary,
  RubricPoint,
  TopicPerformance,
} from "./types";
import type { CoverageMapOutput, GeneratedQuestion } from "./prompts";
import {
  QUESTION_TYPES,
  enabledTypes,
  exactCounts,
  generalBudget,
  generalTypes,
  zeroCounts,
  type QuestionMix,
  type TypeCounts,
} from "./question-mix";

// ---------------------------------------------------------------------------
// Records produced by the pipeline before persistence.
// ---------------------------------------------------------------------------
export interface ObjectiveRecord {
  topic: string;
  subtopic: string | null;
  objective: string;
  bloom: string | null;
  targetQuestions: number;
  sourceRef: string | null;
  position: number;
}

export interface QuestionRecord {
  objectiveIndex: number | null;
  type: QuestionType;
  questionText: string;
  options: ExamOption[] | null;
  correctOption: string | null;
  optionExplanations: Record<string, string> | null;
  modelAnswer: string | null;
  explanation: string;
  rubric: RubricPoint[] | null;
  topic: string;
  subtopic: string | null;
  difficulty: number;
  bloom: string | null;
  sourceDocument: string | null;
  sourceRef: string | null;
  dedupHash: string;
}

// ---------------------------------------------------------------------------
// Text normalisation + dedup.
// ---------------------------------------------------------------------------
export function normalizeStem(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Small, stable, dependency-free hash (djb2) of the normalised stem. */
export function dedupHash(text: string): string {
  const s = normalizeStem(text);
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h) ^ s.charCodeAt(i);
  return (h >>> 0).toString(16);
}

function tokenSet(text: string): Set<string> {
  return new Set(normalizeStem(text).split(" ").filter(Boolean));
}

export function jaccard(a: string, b: string): number {
  const sa = tokenSet(a);
  const sb = tokenSet(b);
  if (sa.size === 0 && sb.size === 0) return 1;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter += 1;
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function isNearDuplicate(a: string, b: string, threshold = 0.82): boolean {
  if (normalizeStem(a) === normalizeStem(b)) return true;
  return jaccard(a, b) >= threshold;
}

/**
 * Filter `incoming` against questions already kept. Mutates the provided
 * accumulators so it can be called batch-by-batch across a long generation run.
 */
export function dedupeQuestions(
  incoming: QuestionRecord[],
  seenHashes: Set<string>,
  seenStems: string[],
  threshold = 0.82,
): { kept: QuestionRecord[]; duplicates: number } {
  const kept: QuestionRecord[] = [];
  let duplicates = 0;
  for (const q of incoming) {
    if (seenHashes.has(q.dedupHash)) {
      duplicates += 1;
      continue;
    }
    if (seenStems.some((stem) => isNearDuplicate(stem, q.questionText, threshold))) {
      duplicates += 1;
      continue;
    }
    kept.push(q);
    seenHashes.add(q.dedupHash);
    seenStems.push(q.questionText);
  }
  return { kept, duplicates };
}

// ---------------------------------------------------------------------------
// Coverage map handling.
// ---------------------------------------------------------------------------
function clampTarget(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(6, Math.round(n)));
}

/** Merge partial coverage maps (from chunked analysis) into one, de-duplicating
 *  objectives within each topic by normalised objective text. */
export function mergeCoverageMaps(maps: CoverageMapOutput[]): CoverageMapOutput {
  const byTopic = new Map<
    string,
    {
      topic: string;
      seen: Set<string>;
      objectives: CoverageMapOutput["topics"][number]["objectives"];
    }
  >();
  for (const map of maps) {
    for (const topic of map.topics ?? []) {
      const key = normalizeStem(topic.topic);
      if (!key) continue;
      let entry = byTopic.get(key);
      if (!entry) {
        entry = { topic: topic.topic, seen: new Set(), objectives: [] };
        byTopic.set(key, entry);
      }
      for (const obj of topic.objectives ?? []) {
        const objKey = normalizeStem(obj.objective);
        if (!objKey || entry.seen.has(objKey)) continue;
        entry.seen.add(objKey);
        entry.objectives.push(obj);
      }
    }
  }
  return {
    topics: [...byTopic.values()].map((e) => ({ topic: e.topic, objectives: e.objectives })),
  };
}

/** Flatten a coverage map into ordered objective records. */
export function buildObjectiveRecords(map: CoverageMapOutput): ObjectiveRecord[] {
  const records: ObjectiveRecord[] = [];
  let position = 0;
  for (const topic of map.topics ?? []) {
    for (const obj of topic.objectives ?? []) {
      const objective = obj.objective?.trim();
      if (!objective) continue;
      records.push({
        topic: topic.topic.trim() || "General",
        subtopic: obj.subtopic?.trim() || null,
        objective,
        bloom: obj.bloom?.trim() || null,
        targetQuestions: clampTarget(obj.target_questions),
        sourceRef: obj.source_ref?.trim() || null,
        position: position++,
      });
    }
  }
  return records;
}

/** Group objective indices into batches bounded by objective count and the sum
 *  of their question targets, so no single generation call is asked for too much. */
export function planGenerationBatches(
  objectives: ObjectiveRecord[],
  opts: { maxObjectives?: number; maxTargets?: number } = {},
): number[][] {
  const maxObjectives = opts.maxObjectives ?? 6;
  const maxTargets = opts.maxTargets ?? 12;
  const batches: number[][] = [];
  let current: number[] = [];
  let targetSum = 0;
  objectives.forEach((obj, index) => {
    const next = obj.targetQuestions;
    if (current.length > 0 && (current.length >= maxObjectives || targetSum + next > maxTargets)) {
      batches.push(current);
      current = [];
      targetSum = 0;
    }
    current.push(index);
    targetSum += next;
  });
  if (current.length) batches.push(current);
  return batches;
}

// ---------------------------------------------------------------------------
// Student-chosen question types and counts (question-mix.ts). Only used when
// the mix isn't the default; the default keeps the objective-driven plan above.
//
// Each objective gets a SlotSpec: `general` questions of whichever general
// type fits (its usual target), plus exact numbers of the fixed-count types.
// Exact counts are spread across objectives in proportion to their targets,
// interleaving topics and types, so 10 MCQs don't all land on the first topic.
// ---------------------------------------------------------------------------
export interface SlotSpec {
  general: number;
  mcq: number;
  short: number;
  long: number;
}
export interface PlanItem extends SlotSpec {
  objective: number;
}

const SLOT_KEYS = ["general", "mcq", "short", "long"] as const;

export function slotDemand(spec: SlotSpec): number {
  return spec.general + spec.mcq + spec.short + spec.long;
}

function emptySpec(): SlotSpec {
  return { general: 0, mcq: 0, short: 0, long: 0 };
}

/**
 * Tie-break order: the first objective of every topic, then the second of
 * every topic, and so on, so ties spread across topics instead of filling the
 * first topic before the next.
 */
export function spreadRank(objectives: { topic: string }[]): number[] {
  const topicOrder = new Map<string, number>();
  const seen = new Map<string, number>();
  const keyed = objectives.map((o, i) => {
    const key = normalizeStem(o.topic) || o.topic;
    if (!topicOrder.has(key)) topicOrder.set(key, topicOrder.size);
    const within = seen.get(key) ?? 0;
    seen.set(key, within + 1);
    return { i, within, topic: topicOrder.get(key)! };
  });
  keyed.sort((a, b) => a.within - b.within || a.topic - b.topic);
  const rank = new Array<number>(objectives.length);
  keyed.forEach((k, r) => {
    rank[k.i] = r;
  });
  return rank;
}

/**
 * The objective that most deserves the next question (Sainte-Laguë: highest
 * weight / (2·load + 1), ties by spread rank). Compared as integer cross
 * products so there is no floating-point drift. -1 when none is allowed.
 */
function pickObjective(
  weights: number[],
  load: number[],
  rank: number[],
  allowed?: (i: number) => boolean,
): number {
  let best = -1;
  for (let i = 0; i < weights.length; i += 1) {
    if (allowed && !allowed(i)) continue;
    if (best === -1) {
      best = i;
      continue;
    }
    const lhs = weights[i]! * (2 * load[best]! + 1);
    const rhs = weights[best]! * (2 * load[i]! + 1);
    if (lhs > rhs || (lhs === rhs && rank[i]! < rank[best]!)) best = i;
  }
  return best;
}

/** One entry per question, types in proportion and interleaved (4 mcq + 2 short → m s m m s m). */
export function interleaveTypes(counts: TypeCounts): QuestionType[] {
  const total = counts.mcq + counts.short + counts.long;
  const given = zeroCounts();
  const out: QuestionType[] = [];
  for (let k = 0; k < total; k += 1) {
    let best: QuestionType | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const t of QUESTION_TYPES) {
      if (given[t] >= counts[t]) continue;
      // How far behind its share this type is, scaled by `total` to stay integral.
      const score = counts[t] * (k + 1) - given[t] * total;
      if (score > bestScore) {
        best = t;
        bestScore = score;
      }
    }
    if (!best) break;
    out.push(best);
    given[best] += 1;
  }
  return out;
}

/** Largest-remainder split of `total` across `weights`; ties go to the lower `rank`. */
export function apportion(weights: number[], total: number, rank?: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const out = weights.map((w) => Math.floor((w * total) / sum));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = weights
    .map((w, i) => ({ i, remainder: (w * total) % sum }))
    .sort((a, b) => b.remainder - a.remainder || (rank ? rank[a.i]! - rank[b.i]! : 0) || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

/**
 * What to write for each objective under a custom mix. General types cover each
 * objective at its usual target (scaled down only if exact counts leave less
 * room than that under the cap); exact counts are spread across objectives.
 */
export function planObjectiveSlots(objectives: ObjectiveRecord[], mix: QuestionMix): SlotSpec[] {
  const plan = objectives.map(emptySpec);
  if (objectives.length === 0) return plan;
  const weights = objectives.map((o) => Math.max(1, o.targetQuestions));
  const rank = spreadRank(objectives);

  if (generalTypes(mix).length > 0) {
    const targets = objectives.map((o) => o.targetQuestions);
    const budget = generalBudget(mix);
    const sum = targets.reduce((a, b) => a + b, 0);
    const general = budget != null && sum > budget ? apportion(weights, budget, rank) : targets;
    general.forEach((g, i) => {
      plan[i]!.general = g;
    });
  }

  const load = objectives.map(() => 0);
  for (const t of interleaveTypes(exactCounts(mix))) {
    const o = pickObjective(weights, load, rank);
    load[o]! += 1;
    plan[o]![t] += 1;
  }
  return plan;
}

/**
 * Pack plan items into generation batches with the same bounds as
 * planGenerationBatches (≤ maxObjectives items, ≤ maxTargets questions). An
 * objective asked for more than maxTargets questions is split across batches.
 */
export function packPlanItems(
  items: PlanItem[],
  opts: { maxObjectives?: number; maxTargets?: number } = {},
): PlanItem[][] {
  const maxObjectives = opts.maxObjectives ?? 6;
  const maxTargets = opts.maxTargets ?? 12;
  const pieces: PlanItem[] = [];
  for (const item of items) {
    const left: SlotSpec = {
      general: item.general,
      mcq: item.mcq,
      short: item.short,
      long: item.long,
    };
    while (slotDemand(left) > 0) {
      const piece: PlanItem = { objective: item.objective, ...emptySpec() };
      let room = maxTargets;
      for (const key of SLOT_KEYS) {
        const take = Math.min(left[key], room);
        piece[key] = take;
        left[key] -= take;
        room -= take;
      }
      pieces.push(piece);
    }
  }
  const batches: PlanItem[][] = [];
  let current: PlanItem[] = [];
  let sum = 0;
  for (const piece of pieces) {
    const demand = slotDemand(piece);
    if (current.length > 0 && (current.length >= maxObjectives || sum + demand > maxTargets)) {
      batches.push(current);
      current = [];
      sum = 0;
    }
    current.push(piece);
    sum += demand;
  }
  if (current.length) batches.push(current);
  return batches;
}

/** Generation batches for a whole custom plan (objectives with nothing to write are skipped). */
export function planCustomBatches(plan: SlotSpec[]): PlanItem[][] {
  return packPlanItems(
    plan.map((spec, objective) => ({ objective, ...spec })).filter((i) => slotDemand(i) > 0),
  );
}

/** Questions of each type in a list. */
export function countByType(questions: { type: QuestionType }[]): TypeCounts {
  const out = zeroCounts();
  for (const q of questions) out[q.type] += 1;
  return out;
}

/** How many more of each exact type are still needed. */
export function exactShortfall(mix: QuestionMix, have: TypeCounts): TypeCounts {
  const want = exactCounts(mix);
  const out = zeroCounts();
  for (const t of QUESTION_TYPES) out[t] = Math.max(0, want[t] - have[t]);
  return out;
}

/** General questions still allowed under the cap; null = no limit. */
export function generalRemaining(mix: QuestionMix, have: TypeCounts): number | null {
  const budget = generalBudget(mix);
  if (budget == null) return null;
  const used = generalTypes(mix).reduce((n, t) => n + have[t], 0);
  return Math.max(0, budget - used);
}

/**
 * Enforce a custom mix on one batch of new (already de-duplicated) questions:
 * drop types the student turned off, keep each exact type within what this
 * batch asked for and what the exam still needs (questions written for the
 * objective that asked for them first), and keep general types within the cap.
 * Order is preserved.
 */
export function applyMixToBatch(
  records: QuestionRecord[],
  items: PlanItem[],
  mix: QuestionMix,
  existing: TypeCounts,
): QuestionRecord[] {
  const allowed = new Set(enabledTypes(mix));
  const general = new Set(generalTypes(mix));
  const need = exactShortfall(mix, existing);
  let generalLeft = generalRemaining(mix, existing) ?? Number.POSITIVE_INFINITY;

  const limit = zeroCounts();
  const perObjective = new Map<number, TypeCounts>();
  for (const item of items) {
    const q = perObjective.get(item.objective) ?? zeroCounts();
    for (const t of QUESTION_TYPES) {
      limit[t] += item[t];
      q[t] += item[t];
    }
    perObjective.set(item.objective, q);
  }
  for (const t of QUESTION_TYPES) limit[t] = Math.min(limit[t], need[t]);

  const keep = records.map(() => false);
  const kept = zeroCounts();
  records.forEach((r, i) => {
    if (!allowed.has(r.type)) return;
    if (general.has(r.type)) {
      if (generalLeft > 0) {
        keep[i] = true;
        generalLeft -= 1;
      }
      return;
    }
    const quota = r.objectiveIndex != null ? perObjective.get(r.objectiveIndex) : undefined;
    if (quota && quota[r.type] > 0 && kept[r.type] < limit[r.type]) {
      keep[i] = true;
      quota[r.type] -= 1;
      kept[r.type] += 1;
    }
  });
  records.forEach((r, i) => {
    if (keep[i] || !allowed.has(r.type) || general.has(r.type)) return;
    if (kept[r.type] < limit[r.type]) {
      keep[i] = true;
      kept[r.type] += 1;
    }
  });
  return records.filter((_, i) => keep[i]);
}

/**
 * Gap-fill for a custom mix: objectives that were meant to get questions but
 * have none, asked again for their plan (exact parts limited to what the exam
 * still needs, general parts to the cap). Returns one batch, or [] when there
 * is nothing worth asking for.
 */
export function planGapFillItems(
  plan: SlotSpec[],
  countsByObjective: number[],
  shortfall: TypeCounts,
  generalLeft: number | null,
  opts: { maxObjectives?: number; maxTargets?: number } = {},
): PlanItem[] {
  const maxObjectives = opts.maxObjectives ?? 6;
  const need = { ...shortfall };
  let gen = generalLeft ?? Number.POSITIVE_INFINITY;
  const items: PlanItem[] = [];
  for (let i = 0; i < plan.length && items.length < maxObjectives; i += 1) {
    const spec = plan[i]!;
    if (slotDemand(spec) === 0 || (countsByObjective[i] ?? 0) > 0) continue;
    const item: PlanItem = {
      objective: i,
      general: Math.min(spec.general, gen),
      mcq: Math.min(spec.mcq, need.mcq),
      short: Math.min(spec.short, need.short),
      long: Math.min(spec.long, need.long),
    };
    if (slotDemand(item) === 0) continue;
    gen -= item.general;
    for (const t of QUESTION_TYPES) need[t] -= item[t];
    items.push(item);
  }
  return packPlanItems(items, opts)[0] ?? [];
}

/**
 * Top-up for exact counts the exam is still short of (usually because the
 * de-duplicator dropped near-repeats). Picks the objectives with the fewest
 * questions so far relative to their weight; `load` should include what
 * earlier top-ups already asked of each objective, so one that keeps coming
 * back empty is asked less and less.
 */
export function planTopUpItems(
  weights: number[],
  rank: number[],
  load: number[],
  shortfall: TypeCounts,
  opts: { maxObjectives?: number; maxTargets?: number } = {},
): PlanItem[] {
  const maxObjectives = opts.maxObjectives ?? 6;
  const maxTargets = opts.maxTargets ?? 12;
  const local = load.slice();
  const chosen = new Map<number, PlanItem>();
  for (const t of interleaveTypes(shortfall).slice(0, maxTargets)) {
    const o = pickObjective(
      weights,
      local,
      rank,
      chosen.size >= maxObjectives ? (i) => chosen.has(i) : undefined,
    );
    if (o < 0) break;
    local[o]! += 1;
    const item = chosen.get(o) ?? { objective: o, ...emptySpec() };
    item[t] += 1;
    chosen.set(o, item);
  }
  return [...chosen.values()].sort((a, b) => a.objective - b.objective);
}

/** How many top-up rounds an exam with this many exact questions may use. */
export function maxTopUpRounds(exactQuestionTotal: number): number {
  return Math.min(30, 3 + Math.ceil(exactQuestionTotal / 12));
}

/**
 * Final objective statuses under a custom mix. An objective that was meant to
 * be covered by general questions and got none is unassessable, as before.
 * One left out only because of the counts the student chose stays 'pending'
 * (not tested in this exam) rather than being flagged.
 */
export function finalizeCustomStatuses(
  plan: SlotSpec[],
  questionObjectiveIndexes: (number | null)[],
): ObjectiveStatus[] {
  const counts = plan.map(() => 0);
  for (const idx of questionObjectiveIndexes) {
    if (idx != null && idx >= 0 && idx < counts.length) counts[idx]! += 1;
  }
  return plan.map((spec, i): ObjectiveStatus => {
    const c = counts[i]!;
    if (c === 0) return spec.general > 0 ? "unassessable" : "pending";
    return c >= slotDemand(spec) ? "covered" : "partial";
  });
}

// ---------------------------------------------------------------------------
// Normalising AI-generated questions into QuestionRecords (with validation).
// ---------------------------------------------------------------------------
function clampDifficulty(n: number): number {
  if (!Number.isFinite(n)) return 2;
  return Math.max(1, Math.min(5, Math.round(n)));
}

export function normalizeGeneratedQuestion(
  gen: GeneratedQuestion,
  objective: ObjectiveRecord | null,
): QuestionRecord | null {
  const questionText = gen.question_text?.trim();
  if (!questionText) return null;

  const base = {
    objectiveIndex: Number.isInteger(gen.objective_index) ? gen.objective_index : null,
    questionText,
    explanation: gen.explanation?.trim() ?? "",
    topic: objective?.topic ?? "General",
    subtopic: objective?.subtopic ?? null,
    difficulty: clampDifficulty(gen.difficulty),
    bloom: gen.bloom?.trim() || objective?.bloom || null,
    sourceDocument: null as string | null,
    sourceRef: objective?.sourceRef ?? null,
    dedupHash: dedupHash(questionText),
  };

  if (gen.type === "mcq") {
    const options = (gen.options ?? [])
      .map((o) => ({ id: (o.id ?? "").trim().toUpperCase(), text: (o.text ?? "").trim() }))
      .filter((o) => o.id && o.text);
    const uniqueIds = new Set(options.map((o) => o.id));
    if (options.length < 2 || uniqueIds.size !== options.length) return null;
    const correct = (gen.correct_option ?? "").trim().toUpperCase();
    if (!correct || !uniqueIds.has(correct)) return null;
    const explanations: Record<string, string> = {};
    for (const entry of gen.option_explanations ?? []) {
      const id = (entry.id ?? "").trim().toUpperCase();
      if (uniqueIds.has(id) && entry.explanation?.trim())
        explanations[id] = entry.explanation.trim();
    }
    return {
      ...base,
      type: "mcq",
      options,
      correctOption: correct,
      optionExplanations: Object.keys(explanations).length ? explanations : null,
      modelAnswer: null,
      rubric: null,
    };
  }

  // short / long
  const modelAnswer = gen.model_answer?.trim();
  if (!modelAnswer) return null;
  const rubric =
    gen.type === "long" && gen.rubric?.length
      ? gen.rubric
          .map((r) => ({
            point: r.point?.trim() ?? "",
            marks: Number.isFinite(r.marks) ? Math.round(r.marks) : 1,
          }))
          .filter((r) => r.point)
      : null;
  return {
    ...base,
    type: gen.type,
    options: null,
    correctOption: null,
    optionExplanations: null,
    modelAnswer,
    rubric: rubric && rubric.length ? rubric : null,
  };
}

// ---------------------------------------------------------------------------
// Coverage accounting + gap detection (deterministic "audit").
// ---------------------------------------------------------------------------
export function accountCoverage(
  objectives: ObjectiveRecord[],
  questionObjectiveIndexes: (number | null)[],
): { counts: number[]; statuses: ObjectiveStatus[]; gaps: number[]; uncovered: number[] } {
  const counts = objectives.map(() => 0);
  for (const idx of questionObjectiveIndexes) {
    if (idx != null && idx >= 0 && idx < counts.length) counts[idx]! += 1;
  }
  const statuses = objectives.map((obj, i): ObjectiveStatus => {
    const c = counts[i]!;
    if (c === 0) return "pending";
    if (c >= obj.targetQuestions) return "covered";
    return "partial";
  });
  const gaps: number[] = [];
  const uncovered: number[] = [];
  objectives.forEach((obj, i) => {
    if (counts[i]! === 0) uncovered.push(i);
    if (counts[i]! < obj.targetQuestions) gaps.push(i);
  });
  return { counts, statuses, gaps, uncovered };
}

/** After gap-fill, objectives still at 0 become 'unassessable'. */
export function finalizeStatuses(
  objectives: ObjectiveRecord[],
  questionObjectiveIndexes: (number | null)[],
): ObjectiveStatus[] {
  const { counts } = accountCoverage(objectives, questionObjectiveIndexes);
  return objectives.map((obj, i): ObjectiveStatus => {
    const c = counts[i]!;
    if (c === 0) return "unassessable";
    if (c >= obj.targetQuestions) return "covered";
    return "partial";
  });
}

// ---------------------------------------------------------------------------
// MCQ grading.
// ---------------------------------------------------------------------------
export function gradeMcq(correctOption: string | null, selected: string | null): boolean {
  if (!correctOption || !selected) return false;
  return correctOption.trim().toUpperCase() === selected.trim().toUpperCase();
}

// ---------------------------------------------------------------------------
// Coverage summary for the exam overview.
// ---------------------------------------------------------------------------
export function buildCoverageSummary(
  objectives: { topic: string; status: ObjectiveStatus }[],
  questions: { type: QuestionType }[],
  warnings: string[],
): CoverageSummary {
  const topicMap = new Map<string, { total: number; covered: number; partial: number }>();
  let covered = 0;
  let partial = 0;
  let unassessable = 0;
  for (const obj of objectives) {
    const entry = topicMap.get(obj.topic) ?? { total: 0, covered: 0, partial: 0 };
    entry.total += 1;
    if (obj.status === "covered") {
      entry.covered += 1;
      covered += 1;
    } else if (obj.status === "partial") {
      entry.partial += 1;
      partial += 1;
    } else if (obj.status === "unassessable") {
      unassessable += 1;
    }
    topicMap.set(obj.topic, entry);
  }
  const topics: CoverageTopic[] = [...topicMap.entries()]
    .map(([topic, e]) => ({
      topic,
      total: e.total,
      covered: e.covered,
      percent: e.total ? Math.round(((e.covered + 0.5 * e.partial) / e.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
  const typeDistribution = { mcq: 0, short: 0, long: 0 };
  for (const q of questions) typeDistribution[q.type] += 1;
  return {
    topics,
    typeDistribution,
    objectives: { total: objectives.length, covered, partial, unassessable },
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Flashcard adaptation.
// ---------------------------------------------------------------------------
export const FLASHCARD_FRONT_MAX = 600;
export const FLASHCARD_BACK_MAX = 1200;

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

export interface FlashcardContent {
  front: string;
  back: string;
}

/**
 * Adapt an exam question into a single, readable flashcard. Long essays are
 * condensed (model answer trimmed, rubric points summarised) rather than dumped.
 */
export function toFlashcard(q: {
  type: QuestionType;
  questionText: string;
  options: ExamOption[] | null;
  correctOption: string | null;
  modelAnswer: string | null;
  explanation: string;
  rubric: RubricPoint[] | null;
}): FlashcardContent {
  if (q.type === "mcq" && q.options) {
    const optionsText = q.options.map((o) => `${o.id}. ${o.text}`).join("\n");
    const front = truncate(`${q.questionText}\n\n${optionsText}`, FLASHCARD_FRONT_MAX);
    const correct = q.options.find((o) => o.id === q.correctOption);
    const answerLine = correct ? `${correct.id}. ${correct.text}` : (q.correctOption ?? "");
    const back = truncate(
      `Answer: ${answerLine}${q.explanation ? `\n\n${q.explanation}` : ""}`,
      FLASHCARD_BACK_MAX,
    );
    return { front, back };
  }

  const front = truncate(q.questionText, FLASHCARD_FRONT_MAX);
  let answer = q.modelAnswer ?? "";
  if (q.rubric?.length) {
    const points = q.rubric.map((r) => `• ${r.point}`).join("\n");
    answer = answer ? `${answer}\n\nKey points:\n${points}` : `Key points:\n${points}`;
  }
  if (q.explanation && answer.length < FLASHCARD_BACK_MAX * 0.7) {
    answer = `${answer}\n\n${q.explanation}`;
  }
  return { front, back: truncate(answer || q.explanation || "See notes.", FLASHCARD_BACK_MAX) };
}

// ---------------------------------------------------------------------------
// Deterministic results summary (NO AI).
// ---------------------------------------------------------------------------
export function computeResultsSummary(
  questions: { id: string; type: QuestionType; topic: string }[],
  answers: {
    questionId: string;
    selectedOption: string | null;
    responseText: string | null;
    isCorrect: boolean | null;
  }[],
  savedFlashcards = 0,
): ResultsSummary {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  let answered = 0;
  let correct = 0;
  let incorrect = 0;
  let written = 0;
  let ungradedWritten = 0;
  const topicAgg = new Map<string, { total: number; correct: number }>();

  for (const q of questions) {
    if (q.type !== "mcq") written += 1;
    const agg = topicAgg.get(q.topic) ?? { total: 0, correct: 0 };
    agg.total += 1;
    const a = byId.get(q.id);
    const hasResponse = Boolean(
      a && (a.selectedOption || (a.responseText && a.responseText.trim())),
    );
    if (hasResponse) answered += 1;
    if (a?.isCorrect === true) {
      correct += 1;
      agg.correct += 1;
    } else if (a?.isCorrect === false) {
      incorrect += 1;
    }
    if (q.type !== "mcq" && a?.isCorrect !== true && a?.isCorrect !== false) {
      ungradedWritten += 1;
    }
    topicAgg.set(q.topic, agg);
  }

  const total = questions.length;
  const graded = correct + incorrect;
  const score = graded ? Math.round((correct / graded) * 100) : 0;
  const topicPerformance: TopicPerformance[] = [...topicAgg.entries()]
    .map(([topic, e]) => ({
      topic,
      correct: e.correct,
      total: e.total,
      percent: e.total ? Math.round((e.correct / e.total) * 100) : 0,
    }))
    .sort((a, b) => a.percent - b.percent);

  // No overall verdict while written answers are still ungraded — judging the
  // whole exam on the auto-graded questions alone would misrepresent it.
  const message =
    graded === 0
      ? "Your exam is complete. Grade your written answers or review the explanations to see your results."
      : ungradedWritten > 0
        ? `Auto-graded questions are marked. Grade your ${ungradedWritten} remaining written answer${ungradedWritten === 1 ? "" : "s"} below to finish scoring.`
        : score >= 80
          ? "Strong result. Review the questions you missed."
          : score >= 60
            ? "Good result. Focus your revision on the lower-scoring topics below."
            : "The topics below need the most revision.";

  return {
    total,
    answered,
    correct,
    incorrect,
    unanswered: total - answered,
    written,
    score,
    savedFlashcards,
    topicPerformance,
    message,
  };
}

// ---------------------------------------------------------------------------
// Source-unit selection (grounding) — keeps generation calls from re-sending
// the whole corpus while still giving each batch the most relevant excerpts.
// ---------------------------------------------------------------------------
export interface SourceUnit {
  document: string;
  unitKind: "page" | "slide";
  unit: number;
  text: string;
}

/** Split units into char-bounded chunks for the (possibly multi-call) mapping stage. */
export function chunkUnitsByChars(units: SourceUnit[], budget = 22000): SourceUnit[][] {
  const chunks: SourceUnit[][] = [];
  let current: SourceUnit[] = [];
  let size = 0;
  for (const unit of units) {
    if (current.length && size + unit.text.length > budget) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(unit);
    size += unit.text.length;
  }
  if (current.length) chunks.push(current);
  return chunks.length ? chunks : [[]];
}

function unitRefLabel(unit: SourceUnit): string {
  return normalizeStem(`${unit.document} ${unit.unitKind} ${unit.unit}`);
}

/**
 * Pick the units most relevant to a set of objectives, up to a char budget, by
 * token overlap (with a boost when an objective's source_ref names the unit).
 * Deterministic and self-contained so generation stays grounded without
 * resending the entire document on every batch.
 */
export function selectRelevantUnits(
  objectives: {
    objective: string;
    topic: string;
    subtopic: string | null;
    sourceRef: string | null;
  }[],
  units: SourceUnit[],
  budget = 15000,
): SourceUnit[] {
  if (units.length === 0) return [];
  const query = tokenSet(
    objectives.map((o) => `${o.topic} ${o.subtopic ?? ""} ${o.objective}`).join(" "),
  );
  const refs = objectives
    .map((o) => (o.sourceRef ? normalizeStem(o.sourceRef) : ""))
    .filter(Boolean);

  const scored = units.map((unit, index) => {
    const tokens = tokenSet(unit.text);
    let overlap = 0;
    for (const t of query) if (tokens.has(t)) overlap += 1;
    const label = unitRefLabel(unit);
    const refBoost = refs.some((r) => r.includes(label) || label.includes(r)) ? 8 : 0;
    return { unit, index, score: overlap + refBoost };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);

  const chosen: SourceUnit[] = [];
  let size = 0;
  for (const entry of scored) {
    if (chosen.length && size + entry.unit.text.length > budget) continue;
    chosen.push(entry.unit);
    size += entry.unit.text.length;
    if (size >= budget) break;
  }
  // Restore reading order for coherent context.
  return chosen.sort((a, b) =>
    a.document === b.document ? a.unit - b.unit : a.document.localeCompare(b.document),
  );
}

// ---------------------------------------------------------------------------
// Progress estimation for the generation UI.
// ---------------------------------------------------------------------------
export function estimateProgressPercent(
  stage: string,
  data: { objectivesTotal: number; objectivesCovered: number; questionsGenerated: number },
): number {
  switch (stage) {
    case "extracting":
      return 8;
    case "mapping":
      return 25;
    case "generating": {
      if (data.objectivesTotal === 0) return 45;
      const ratio = Math.min(1, data.objectivesCovered / data.objectivesTotal);
      return 40 + Math.round(ratio * 45); // 40 → 85
    }
    case "auditing":
      return 92;
    case "done":
      return 100;
    default:
      return 0;
  }
}
