import * as assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { zipSync, strToU8 } from "fflate";
import {
  accountCoverage,
  applyMixToBatch,
  buildCoverageSummary,
  buildObjectiveRecords,
  chunkUnitsByChars,
  computeResultsSummary,
  countByType,
  dedupHash,
  dedupeQuestions,
  estimateProgressPercent,
  exactShortfall,
  finalizeCustomStatuses,
  finalizeStatuses,
  gradeMcq,
  isNearDuplicate,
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
  toFlashcard,
  type ObjectiveRecord,
  type PlanItem,
  type QuestionRecord,
} from "../src/features/exam-generator/pipeline.js";
import {
  DEFAULT_MIX_DRAFT,
  DEFAULT_QUESTION_MIX,
  draftToMix,
  exactCounts,
  exactTotal,
  generalBudget,
  generalTypes,
  isDefaultMix,
  parseCount,
  parseQuestionMix,
  readStoredMix,
  validateQuestionMix,
  type QuestionMix,
} from "../src/features/exam-generator/question-mix.js";
import {
  detectKind,
  extractPptx,
  finalizeExtraction,
  looksEmpty,
  slideTextFromXml,
  ExtractionError,
  type ExtractedUnit,
} from "../src/features/exam-generator/extract-text.js";
import {
  buildUploadedContent,
  parseUploadedContent,
} from "../src/features/exam-generator/upload-content.js";
import {
  coverageMapSchema,
  questionBatchSchema,
  writtenGradeSchema,
  buildCoverageMapPrompt,
  buildGradingPrompt,
  buildQuestionBatchPrompt,
} from "../src/features/exam-generator/prompts.js";
import type { GeneratedQuestion } from "../src/features/exam-generator/prompts.js";

type Test = { name: string; run: () => void };
const tests: Test[] = [];
const test = (name: string, run: () => void) => tests.push({ name, run });

const objective = (over: Partial<ObjectiveRecord> = {}): ObjectiveRecord => ({
  topic: "Heart failure",
  subtopic: null,
  objective: "Define heart failure",
  bloom: null,
  targetQuestions: 1,
  sourceRef: null,
  position: 0,
  ...over,
});

const mcqGen = (over: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  objective_index: 0,
  type: "mcq",
  question_text: "Which finding suggests acute pulmonary oedema?",
  options: [
    { id: "A", text: "Pink frothy sputum" },
    { id: "B", text: "Dry mucous membranes" },
  ],
  correct_option: "A",
  option_explanations: [
    { id: "A", explanation: "Classic sign." },
    { id: "B", explanation: "Suggests dehydration." },
  ],
  model_answer: null,
  explanation: "Pink frothy sputum is characteristic.",
  rubric: null,
  difficulty: 3,
  bloom: "application",
  ...over,
});

// --- Document detection + extraction ---------------------------------------
test("detectKind recognises pdf, pptx, and rejects unsupported", () => {
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00]);
  assert.equal(detectKind("notes.pdf", pdfBytes), "pdf");
  assert.equal(detectKind("deck.pptx", zipBytes), "pptx");
  assert.equal(detectKind("image.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
});

test("slideTextFromXml pulls runs and splits paragraphs, decoding entities", () => {
  const xml =
    "<a:p><a:r><a:t>Heart failure &amp; oedema</a:t></a:r></a:p><a:p><a:r><a:t>Reduced EF</a:t></a:r></a:p>";
  assert.equal(slideTextFromXml(xml), "Heart failure & oedema\nReduced EF");
});

test("extractPptx reads slides in order from a real zip", () => {
  const slide = (t: string) => strToU8(`<p:sld><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:sld>`);
  const zip = zipSync({
    "ppt/slides/slide1.xml": slide("Cardiac anatomy"),
    "ppt/slides/slide2.xml": slide("Valvular disease"),
    "ppt/presentation.xml": strToU8("<x/>"),
  });
  const units = extractPptx("deck.pptx", zip);
  assert.equal(units.length, 2);
  assert.equal(units[0]!.unit, 1);
  assert.equal(units[0]!.text, "Cardiac anatomy");
  assert.equal(units[1]!.text, "Valvular disease");
});

test("extractPptx throws for a zip with no slides", () => {
  const zip = zipSync({ "docProps/core.xml": strToU8("<x/>") });
  assert.throws(() => extractPptx("deck.pptx", zip), ExtractionError);
});

test("finalizeExtraction flags scanned/empty and records skipped-unit warnings", () => {
  const empty: ExtractedUnit[] = [{ document: "d", unitKind: "page", unit: 1, text: "" }];
  assert.ok(looksEmpty(empty));
  assert.throws(() => finalizeExtraction("d.pdf", "pdf", empty), ExtractionError);

  const partial: ExtractedUnit[] = [
    {
      document: "d",
      unitKind: "page",
      unit: 1,
      text: "A long readable paragraph about physiology.",
    },
    { document: "d", unitKind: "page", unit: 2, text: "" },
  ];
  const out = finalizeExtraction("d.pdf", "pdf", partial);
  assert.equal(out.units.length, 1);
  assert.match(out.warning ?? "", /couldn’t be read/);
});

test("extractPptx keeps speaker notes and skips embedded media", () => {
  const xml = (t: string) => strToU8(`<p:sld><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:sld>`);
  const zip = zipSync({
    "ppt/slides/slide1.xml": xml("Murmurs"),
    "ppt/notesSlides/notesSlide1.xml": xml("Listen at the apex"),
    "ppt/media/video1.mp4": new Uint8Array(2048).fill(7),
  });
  const units = extractPptx("deck.pptx", zip);
  assert.equal(units.length, 1);
  assert.equal(units[0]!.text, "Murmurs\n[Speaker notes] Listen at the apex");
});

// --- Browser → server upload payload ---------------------------------------
test("uploaded content round-trips through JSON into pipeline units", () => {
  const pdf = finalizeExtraction("Cardio.pdf", "pdf", [
    { document: "Cardio.pdf", unitKind: "page", unit: 1, text: "Heart failure basics and NYHA." },
    { document: "Cardio.pdf", unitKind: "page", unit: 2, text: "" },
    { document: "Cardio.pdf", unitKind: "page", unit: 3, text: "Diuretics and ACE inhibitors." },
  ]);
  const deck = finalizeExtraction("Renal.pptx", "pptx", [
    {
      document: "Renal.pptx",
      unitKind: "slide",
      unit: 1,
      text: "The nephron: glomerulus, tubules and the loop of Henle",
    },
  ]);
  const wire = JSON.parse(
    JSON.stringify(
      buildUploadedContent([pdf, deck], [{ name: "scan.pdf", reason: "Image-only PDF." }]),
    ),
  );
  const out = parseUploadedContent(wire);
  assert.deepEqual(
    out.units.map((u) => [u.document, u.unitKind, u.unit]),
    [
      ["Cardio.pdf", "page", 1],
      ["Cardio.pdf", "page", 3],
      ["Renal.pptx", "slide", 1],
    ],
  );
  assert.deepEqual(out.sourceDocuments, [
    { name: "Cardio.pdf", kind: "pdf", unitCount: 3 },
    { name: "Renal.pptx", kind: "pptx", unitCount: 1 },
  ]);
  assert.equal(out.warnings[0], "“scan.pdf”: Image-only PDF.");
  assert.match(out.warnings[1] ?? "", /1 page in “Cardio.pdf” couldn’t be read/);
});

test("parseUploadedContent rejects malformed, oversized and empty payloads", () => {
  assert.throws(() => parseUploadedContent({ documents: "nope" }), /couldn’t be read/);
  assert.throws(() => parseUploadedContent(null), /couldn’t be read/);
  const doc = (i: number) => ({
    name: `f${i}.pdf`,
    kind: "pdf",
    unitCount: 1,
    units: [{ unit: 1, text: "Some text" }],
    warning: null,
  });
  const tooMany = {
    documents: Array.from({ length: 10 }, (_, i) => doc(i)),
    skipped: Array.from({ length: 6 }, (_, i) => ({ name: `s${i}`, reason: "x" })),
  };
  assert.throws(() => parseUploadedContent(tooMany), /at most 15 files/);
  // Whitespace-only text is not readable; with nothing else, the first warning surfaces.
  const blank = { ...doc(0), units: [{ unit: 1, text: "   " }] };
  assert.throws(
    () => parseUploadedContent({ documents: [blank], skipped: [] }),
    /“f0.pdf”: No readable text/,
  );
  assert.throws(
    () => parseUploadedContent({ documents: [], skipped: [{ name: "a.pdf", reason: "Scanned." }] }),
    /“a.pdf”: Scanned\./,
  );
});

// --- Coverage map ----------------------------------------------------------
test("mergeCoverageMaps dedupes objectives within a topic", () => {
  const merged = mergeCoverageMaps([
    {
      topics: [
        {
          topic: "Heart failure",
          objectives: [
            {
              subtopic: null,
              objective: "Define HF",
              bloom: null,
              target_questions: 2,
              source_ref: null,
            },
          ],
        },
      ],
    },
    {
      topics: [
        {
          topic: "Heart Failure",
          objectives: [
            {
              subtopic: null,
              objective: "define hf",
              bloom: null,
              target_questions: 1,
              source_ref: null,
            },
            {
              subtopic: null,
              objective: "Classify HF",
              bloom: null,
              target_questions: 1,
              source_ref: null,
            },
          ],
        },
      ],
    },
  ]);
  assert.equal(merged.topics.length, 1);
  assert.equal(merged.topics[0]!.objectives.length, 2);
});

test("buildObjectiveRecords clamps targets and keeps every objective (no cap)", () => {
  const topics = Array.from({ length: 40 }, (_, t) => ({
    topic: `Topic ${t}`,
    objectives: Array.from({ length: 4 }, (_, o) => ({
      subtopic: null,
      objective: `Objective ${t}-${o}`,
      bloom: null,
      target_questions: 99, // should clamp to 6
      source_ref: null,
    })),
  }));
  const records = buildObjectiveRecords({ topics });
  assert.equal(records.length, 160);
  assert.ok(records.every((r) => r.targetQuestions === 6));
  assert.equal(records[0]!.position, 0);
  assert.equal(records[159]!.position, 159);
});

// --- Batch planning (comprehensiveness / no cap) ---------------------------
test("planGenerationBatches partitions ALL objectives with nothing dropped", () => {
  const objectives = Array.from({ length: 150 }, (_, i) =>
    objective({ position: i, targetQuestions: 3 }),
  );
  const batches = planGenerationBatches(objectives);
  const covered = batches.flat().sort((a, b) => a - b);
  assert.equal(covered.length, 150);
  assert.deepEqual(
    covered,
    Array.from({ length: 150 }, (_, i) => i),
  );
  assert.ok(batches.every((b) => b.length <= 6));
});

test("a 400-objective coverage map yields 400 objectives across batches (pagination-free)", () => {
  const topics = [
    {
      topic: "Big",
      objectives: Array.from({ length: 400 }, (_, i) => ({
        subtopic: null,
        objective: `Obj ${i}`,
        bloom: null,
        target_questions: 1,
        source_ref: null,
      })),
    },
  ];
  const records = buildObjectiveRecords({ topics });
  assert.equal(records.length, 400);
  assert.equal(planGenerationBatches(records).flat().length, 400);
});

// --- Question normalisation (all three types) ------------------------------
test("normalizeGeneratedQuestion accepts a valid MCQ and maps option explanations", () => {
  const rec = normalizeGeneratedQuestion(mcqGen(), objective());
  assert.ok(rec);
  assert.equal(rec!.type, "mcq");
  assert.equal(rec!.correctOption, "A");
  assert.equal(rec!.optionExplanations?.["A"], "Classic sign.");
  assert.equal(rec!.topic, "Heart failure");
});

test("normalizeGeneratedQuestion rejects an MCQ whose correct option is absent", () => {
  assert.equal(normalizeGeneratedQuestion(mcqGen({ correct_option: "Z" }), objective()), null);
});

test("normalizeGeneratedQuestion accepts short and long answers, requires a model answer", () => {
  const short = normalizeGeneratedQuestion(
    {
      objective_index: 0,
      type: "short",
      question_text: "Define preload.",
      options: null,
      correct_option: null,
      option_explanations: null,
      model_answer: "End-diastolic stretch.",
      explanation: "",
      rubric: null,
      difficulty: 1,
      bloom: null,
    },
    objective(),
  );
  assert.ok(short && short.type === "short" && short.modelAnswer);
  const long = normalizeGeneratedQuestion(
    {
      objective_index: 0,
      type: "long",
      question_text: "Describe HF management.",
      options: null,
      correct_option: null,
      option_explanations: null,
      model_answer: "Diuretics, ACE-i...",
      explanation: "",
      rubric: [{ point: "Diuretics", marks: 2 }],
      difficulty: 4,
      bloom: null,
    },
    objective(),
  );
  assert.ok(long && long.type === "long" && long.rubric?.length === 1);
  const bad = normalizeGeneratedQuestion(
    {
      objective_index: 0,
      type: "short",
      question_text: "Q",
      options: null,
      correct_option: null,
      option_explanations: null,
      model_answer: "",
      explanation: "",
      rubric: null,
      difficulty: 1,
      bloom: null,
    },
    objective(),
  );
  assert.equal(bad, null);
});

// --- Duplicate detection ---------------------------------------------------
test("dedupeQuestions removes exact and near-duplicates across batches", () => {
  const q = (text: string): QuestionRecord => ({
    objectiveIndex: 0,
    type: "short",
    questionText: text,
    options: null,
    correctOption: null,
    optionExplanations: null,
    modelAnswer: "x",
    explanation: "",
    rubric: null,
    topic: "t",
    subtopic: null,
    difficulty: 1,
    bloom: null,
    sourceDocument: null,
    sourceRef: null,
    dedupHash: dedupHash(text),
  });
  const seenHashes = new Set<string>();
  const seenStems: string[] = [];
  const batch1 = dedupeQuestions([q("Define cardiac output clearly")], seenHashes, seenStems);
  assert.equal(batch1.kept.length, 1);
  const batch2 = dedupeQuestions(
    [
      q("Define cardiac output clearly"),
      q("Clearly define cardiac output"),
      q("What are the causes of hepatic failure"),
    ],
    seenHashes,
    seenStems,
  );
  assert.equal(batch2.duplicates, 2); // exact hash + reordered near-dup
  assert.equal(batch2.kept.length, 1);
  assert.ok(isNearDuplicate("Define cardiac output clearly", "Clearly define cardiac output"));
});

// --- Coverage audit + gap-fill + partial recovery --------------------------
test("accountCoverage finds gaps; finalizeStatuses marks 0-count objectives unassessable", () => {
  const objs = [
    objective({ position: 0, targetQuestions: 2 }),
    objective({ position: 1, objective: "Classify HF" }),
    objective({ position: 2, objective: "List causes" }),
  ];
  const indexes = [0, 1]; // obj0 has 1/2, obj1 has 1/1, obj2 has 0
  const acc = accountCoverage(objs, indexes);
  assert.deepEqual(acc.counts, [1, 1, 0]);
  assert.deepEqual(acc.uncovered, [2]);
  assert.deepEqual(acc.statuses, ["partial", "covered", "pending"]);
  const final = finalizeStatuses(objs, indexes);
  assert.deepEqual(final, ["partial", "covered", "unassessable"]);
});

// --- MCQ + written grading -------------------------------------------------
test("gradeMcq is case-insensitive and safe on nulls", () => {
  assert.equal(gradeMcq("A", "a"), true);
  assert.equal(gradeMcq("A", "B"), false);
  assert.equal(gradeMcq("A", null), false);
  assert.equal(gradeMcq(null, "A"), false);
});

test("written grading schema + prompt are well-formed", () => {
  // A written grade must say whether the answer shows sufficient understanding:
  // that judgement (not the verdict label) decides whether it counts as correct.
  assert.ok(
    writtenGradeSchema.safeParse({
      verdict: "partially_correct",
      sufficient_understanding: true,
      feedback: "Mention preload.",
    }).success,
  );
  assert.equal(
    writtenGradeSchema.safeParse({ verdict: "partially_correct", feedback: "Mention preload." })
      .success,
    false,
  );
  assert.equal(
    writtenGradeSchema.safeParse({
      verdict: "maybe",
      sufficient_understanding: false,
      feedback: "x",
    }).success,
    false,
  );
  const prompt = buildGradingPrompt({
    question: "Define preload.",
    modelAnswer: "EDV stretch.",
    rubric: [{ point: "Stretch", marks: 1 }],
    studentAnswer: "the stretch",
  });
  assert.match(prompt, /EXPECTED ANSWER/);
  assert.match(prompt, /sufficient_understanding/);
  assert.match(prompt, /MARKING RUBRIC/);
  assert.match(prompt, /the stretch/);
});

// --- Flashcard adaptation --------------------------------------------------
test("toFlashcard builds answerable cards and condenses long answers within limits", () => {
  const mcqCard = toFlashcard({
    type: "mcq",
    questionText: "Which sign?",
    options: [
      { id: "A", text: "Pink sputum" },
      { id: "B", text: "Dry mouth" },
    ],
    correctOption: "A",
    modelAnswer: null,
    explanation: "Classic.",
    rubric: null,
  });
  assert.match(mcqCard.front, /A\. Pink sputum/);
  assert.match(mcqCard.back, /Answer: A\. Pink sputum/);

  const longAnswer = "x".repeat(5000);
  const longCard = toFlashcard({
    type: "long",
    questionText: "Describe management.",
    options: null,
    correctOption: null,
    modelAnswer: longAnswer,
    explanation: "note",
    rubric: [{ point: "Diuretics", marks: 2 }],
  });
  assert.ok(longCard.front.length <= 600);
  assert.ok(longCard.back.length <= 1200);
  assert.match(longCard.back, /…$/); // truncated
});

// --- Deterministic results summary (no AI) ---------------------------------
test("computeResultsSummary aggregates deterministically and ranks weak topics first", () => {
  const questions = [
    { id: "1", type: "mcq" as const, topic: "HF" },
    { id: "2", type: "mcq" as const, topic: "HF" },
    { id: "3", type: "mcq" as const, topic: "Arrhythmia" },
    { id: "4", type: "short" as const, topic: "Arrhythmia" },
  ];
  const answers = [
    { questionId: "1", selectedOption: "A", responseText: null, isCorrect: true },
    { questionId: "2", selectedOption: "A", responseText: null, isCorrect: true },
    { questionId: "3", selectedOption: "B", responseText: null, isCorrect: false },
    { questionId: "4", selectedOption: null, responseText: "my answer", isCorrect: null },
  ];
  const s = computeResultsSummary(questions, answers, 2);
  assert.equal(s.total, 4);
  assert.equal(s.answered, 4);
  assert.equal(s.correct, 2);
  assert.equal(s.incorrect, 1);
  assert.equal(s.written, 1);
  assert.equal(s.score, 67); // 2 of 3 graded correct
  assert.equal(s.savedFlashcards, 2);
  assert.equal(s.topicPerformance[0]!.topic, "Arrhythmia"); // 0% — weakest first
});

test("computeResultsSummary withholds an overall verdict while written answers are ungraded", () => {
  const questions = [
    { id: "1", type: "mcq" as const, topic: "HF" },
    { id: "2", type: "short" as const, topic: "HF" },
    { id: "3", type: "long" as const, topic: "HF" },
  ];
  const pending = computeResultsSummary(questions, [
    { questionId: "1", selectedOption: "A", responseText: null, isCorrect: true },
    { questionId: "2", selectedOption: null, responseText: "answer", isCorrect: null },
    { questionId: "3", selectedOption: null, responseText: "answer", isCorrect: null },
  ]);
  assert.match(pending.message, /Grade your 2 remaining written answers/);

  const graded = computeResultsSummary(questions, [
    { questionId: "1", selectedOption: "A", responseText: null, isCorrect: true },
    { questionId: "2", selectedOption: null, responseText: "answer", isCorrect: true },
    { questionId: "3", selectedOption: null, responseText: "answer", isCorrect: true },
  ]);
  assert.equal(graded.score, 100);
  assert.doesNotMatch(graded.message, /remaining written/);
});

test("computeResultsSummary handles a fully unanswered exam without dividing by zero", () => {
  const s = computeResultsSummary([{ id: "1", type: "mcq", topic: "T" }], [], 0);
  assert.equal(s.score, 0);
  assert.equal(s.unanswered, 1);
});

// --- Coverage summary + grounding + progress -------------------------------
test("buildCoverageSummary reports type distribution, per-topic percent and warnings", () => {
  const cov = buildCoverageSummary(
    [
      { topic: "HF", status: "covered" },
      { topic: "HF", status: "partial" },
      { topic: "Arr", status: "unassessable" },
    ],
    [{ type: "mcq" }, { type: "mcq" }, { type: "short" }, { type: "long" }],
    ["1 slide skipped"],
  );
  assert.deepEqual(cov.typeDistribution, { mcq: 2, short: 1, long: 1 });
  assert.equal(cov.objectives.total, 3);
  assert.equal(cov.objectives.unassessable, 1);
  const hf = cov.topics.find((t) => t.topic === "HF")!;
  assert.equal(hf.percent, 75); // (1 + 0.5)/2
  assert.deepEqual(cov.warnings, ["1 slide skipped"]);
});

test("selectRelevantUnits prefers matching units and respects a budget", () => {
  const units = [
    {
      document: "d",
      unitKind: "slide" as const,
      unit: 1,
      text: "heart failure pathophysiology and ejection fraction",
    },
    {
      document: "d",
      unitKind: "slide" as const,
      unit: 2,
      text: "unrelated microbiology content about bacteria",
    },
  ];
  const chosen = selectRelevantUnits(
    [
      {
        objective: "ejection fraction in heart failure",
        topic: "HF",
        subtopic: null,
        sourceRef: null,
      },
    ],
    units,
    10000,
  );
  assert.equal(chosen[0]!.unit, 1);
  assert.ok(chunkUnitsByChars(units, 20).length >= 1);
});

test("estimateProgressPercent increases across stages", () => {
  const data = { objectivesTotal: 10, objectivesCovered: 5, questionsGenerated: 20 };
  assert.ok(estimateProgressPercent("extracting", data) < estimateProgressPercent("mapping", data));
  assert.ok(estimateProgressPercent("mapping", data) < estimateProgressPercent("generating", data));
  assert.ok(
    estimateProgressPercent("generating", data) < estimateProgressPercent("auditing", data),
  );
  assert.equal(estimateProgressPercent("done", data), 100);
});

// --- Structured-output schemas round-trip ----------------------------------
test("coverageMapSchema and questionBatchSchema parse valid model output", () => {
  assert.ok(
    coverageMapSchema.safeParse({
      topics: [
        {
          topic: "HF",
          objectives: [
            {
              subtopic: null,
              objective: "Define HF",
              bloom: null,
              target_questions: 2,
              source_ref: "deck · slide 1",
            },
          ],
        },
      ],
    }).success,
  );
  assert.ok(questionBatchSchema.safeParse({ questions: [mcqGen()] }).success);
  const prompt = buildQuestionBatchPrompt({
    objectives: [
      { index: 0, topic: "HF", subtopic: null, objective: "Define HF", bloom: null, target: 2 },
    ],
    sourceExcerpt: "Heart failure is...",
  });
  assert.match(prompt, /OBJECTIVES/);
  assert.match(prompt, /SOURCE EXCERPT/);
});

// --- Question types and counts (question-mix.ts) ----------------------------
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const mixOf = (
  mcq: QuestionMix["mcq"]["count"] | false,
  short: QuestionMix["short"]["count"] | false,
  long: QuestionMix["long"]["count"] | false,
): QuestionMix => ({
  mcq: mcq === false ? { enabled: false, count: "general" } : { enabled: true, count: mcq },
  short: short === false ? { enabled: false, count: "general" } : { enabled: true, count: short },
  long: long === false ? { enabled: false, count: "general" } : { enabled: true, count: long },
});

// Three topics, eight objectives, mixed targets.
const mixObjectives = (): ObjectiveRecord[] =>
  [
    ["Cardio", 3],
    ["Cardio", 2],
    ["Cardio", 1],
    ["Renal", 2],
    ["Renal", 1],
    ["Resp", 3],
    ["Resp", 1],
    ["Resp", 2],
  ].map(([topic, target], i) =>
    objective({
      topic: topic as string,
      objective: `Objective ${i}`,
      targetQuestions: target as number,
      position: i,
    }),
  );

const recordOf = (
  type: QuestionRecord["type"],
  objectiveIndex: number | null,
  text: string,
): QuestionRecord => ({
  objectiveIndex,
  type,
  questionText: text,
  options: null,
  correctOption: null,
  optionExplanations: null,
  modelAnswer: "x",
  explanation: "",
  rubric: null,
  topic: "T",
  subtopic: null,
  difficulty: 2,
  bloom: null,
  sourceDocument: null,
  sourceRef: null,
  dedupHash: dedupHash(text),
});

test("default prompts are byte-for-byte unchanged (custom mix is opt-in)", () => {
  // Hashes of the prompts as they were before question types/counts existed.
  const objectives = [
    {
      index: 0,
      topic: "Heart failure",
      subtopic: "Acute",
      objective: "Recognise pulmonary oedema",
      bloom: "application",
      target: 2,
    },
    { index: 3, topic: "Renal", subtopic: null, objective: "Define AKI", bloom: null, target: 1 },
  ];
  const units = [
    {
      document: "notes.pdf",
      unitKind: "page" as const,
      unit: 1,
      text: "AKI is a rise in creatinine.",
    },
  ];
  const batch = buildQuestionBatchPrompt({
    objectives,
    sourceExcerpt: "[notes.pdf · page 1]\nAKI is a rise in creatinine.",
  });
  assert.equal(sha256(batch), "e328abb825caff45362ad9e8346ef588d11f421e9df8258b9ce4c12ba8b4167e");
  assert.equal(
    sha256(buildCoverageMapPrompt(units, null)),
    "bdea7eac3a2fe8b14298d7a68535b5c202e9e4a85c0b4ef175c9f71eaeecf012",
  );
  assert.equal(
    sha256(buildCoverageMapPrompt(units, "AKI", null)),
    "c291d18a1af236f655f21b240677c8dddd893395ca04314ab3718b9ea8ebc82c",
  );
  // The exact-count note is added only when there are exact counts.
  const withRequest = buildCoverageMapPrompt(units, null, {
    total: 30,
    description: "30 question(s) of type mcq",
  });
  assert.match(withRequest, /exactly 30 question\(s\) of type mcq/);
  assert.ok(withRequest.indexOf("exactly 30") < withRequest.indexOf("SOURCE MATERIAL:"));
});

test("validateQuestionMix: defaults pass; counts must be positive whole numbers; ≥1 type; ≤300", () => {
  assert.deepEqual(validateQuestionMix(DEFAULT_QUESTION_MIX), []);
  assert.ok(isDefaultMix(DEFAULT_QUESTION_MIX));
  assert.ok(isDefaultMix(draftToMix(DEFAULT_MIX_DRAFT)));

  const none = validateQuestionMix(mixOf(false, false, false));
  assert.equal(none.length, 1);
  assert.equal(none[0]!.type, null);
  assert.match(none[0]!.message, /at least one question type/);

  for (const bad of [0, -3, 2.5, Number.NaN]) {
    const issues = validateQuestionMix(mixOf(bad, "general", "general"));
    assert.equal(issues.length, 1, `count ${bad} should be rejected`);
    assert.equal(issues[0]!.type, "mcq");
  }
  // A bad count on a type that is switched off doesn't matter.
  assert.deepEqual(
    validateQuestionMix({ ...mixOf(false, 5, "general"), mcq: { enabled: false, count: 0 } }),
    [],
  );

  assert.deepEqual(validateQuestionMix(mixOf(100, 100, 100)), []);
  const over = validateQuestionMix(mixOf(200, 101, false));
  assert.equal(over.length, 1);
  assert.match(over[0]!.message, /301 questions/);
  // Exact counts at the cap leave nothing for a General type.
  assert.equal(validateQuestionMix(mixOf(300, "general", false)).length, 1);
  assert.deepEqual(validateQuestionMix(mixOf(300, false, false)), []);
  assert.deepEqual(validateQuestionMix(mixOf(1, false, false)), []);
});

test("draftToMix / parseCount read typed counts strictly", () => {
  assert.equal(parseCount(" 12 "), 12);
  for (const s of ["", "  ", "1.5", "-2", "1e2", "ten", "0x10"]) {
    assert.ok(Number.isNaN(parseCount(s)), `"${s}" is not a count`);
  }
  assert.equal(parseCount("0"), 0); // a number, rejected by validateQuestionMix
  const mix = draftToMix({
    mcq: { enabled: true, mode: "exact", value: "25" },
    short: { enabled: true, mode: "general", value: "40" },
    long: { enabled: false, mode: "exact", value: "" },
  });
  assert.deepEqual(mix.mcq, { enabled: true, count: 25 });
  assert.deepEqual(mix.short, { enabled: true, count: "general" });
  assert.equal(mix.long.enabled, false);
  assert.deepEqual(validateQuestionMix(mix), []);
  assert.deepEqual(exactCounts(mix), { mcq: 25, short: 0, long: 0 });
  assert.equal(exactTotal(mix), 25);
  assert.equal(generalBudget(mix), 275);
  assert.equal(generalBudget(mixOf("general", false, "general")), null);
});

test("parseQuestionMix: absent → default; validates; normalises types that are off", () => {
  for (const raw of [null, undefined, ""]) {
    const r = parseQuestionMix(raw);
    assert.ok(r.ok && isDefaultMix(r.mix));
  }
  const ok = parseQuestionMix(
    JSON.stringify({
      mcq: { enabled: true, count: 20 },
      short: { enabled: false, count: 999 },
      long: { enabled: true, count: "general" },
    }),
  );
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.deepEqual(ok.mix.short, { enabled: false, count: "general" });
    assert.deepEqual(ok.mix.mcq, { enabled: true, count: 20 });
  }
  assert.equal(parseQuestionMix("{not json").ok, false);
  assert.equal(parseQuestionMix(JSON.stringify({ mcq: { enabled: true } })).ok, false);
  assert.equal(parseQuestionMix(JSON.stringify(mixOf(0, false, false))).ok, false);
  assert.equal(parseQuestionMix(JSON.stringify(mixOf(false, false, false))).ok, false);
  assert.equal(parseQuestionMix(JSON.stringify(mixOf(250, 51, false))).ok, false);
  assert.equal(parseQuestionMix(JSON.stringify(mixOf(1.5, false, false))).ok, false);
  // Stored on the job: the default (or garbage) reads as null → original path.
  assert.equal(readStoredMix(undefined), null);
  assert.equal(readStoredMix(DEFAULT_QUESTION_MIX), null);
  assert.equal(readStoredMix({ junk: true }), null);
  assert.deepEqual(readStoredMix(mixOf(10, false, false)), mixOf(10, false, false));
});

test("planObjectiveSlots spreads exact counts across topics and types, summing exactly", () => {
  const objectives = mixObjectives();
  const plan = planObjectiveSlots(objectives, mixOf(4, 2, false));
  const sum = (k: "general" | "mcq" | "short" | "long") => plan.reduce((n, s) => n + s[k], 0);
  assert.equal(sum("mcq"), 4);
  assert.equal(sum("short"), 2);
  assert.equal(sum("long"), 0);
  assert.equal(sum("general"), 0);
  // Six questions over three topics: every topic gets some.
  for (const topic of ["Cardio", "Renal", "Resp"]) {
    const n = plan.reduce(
      (acc, s, i) => acc + (objectives[i]!.topic === topic ? slotDemand(s) : 0),
      0,
    );
    assert.ok(n > 0, `${topic} got no questions`);
  }
  // Large counts land in proportion to the objectives' targets.
  const big = planObjectiveSlots(objectives, mixOf(150, false, false));
  assert.equal(
    big.reduce((n, s) => n + s.mcq, 0),
    150,
  );
  assert.ok(big[0]!.mcq > big[2]!.mcq, "target-3 objective should get more than target-1");
});

test("a General-only subset keeps the original targets and batches", () => {
  const objectives = Array.from({ length: 40 }, (_, i) =>
    objective({ position: i, topic: `T${i % 4}`, targetQuestions: (i % 6) + 1 }),
  );
  const plan = planObjectiveSlots(objectives, mixOf("general", false, false));
  assert.deepEqual(
    plan.map((s) => s.general),
    objectives.map((o) => o.targetQuestions),
  );
  const custom = planCustomBatches(plan).map((b) => b.map((i) => i.objective));
  assert.deepEqual(custom, planGenerationBatches(objectives));
});

test("mixed General + exact counts never plan more than 300 questions", () => {
  const objectives = Array.from({ length: 200 }, (_, i) =>
    objective({ position: i, topic: `T${i % 7}`, targetQuestions: 3 }),
  );
  const mix = mixOf(100, "general", false);
  const plan = planObjectiveSlots(objectives, mix);
  const general = plan.reduce((n, s) => n + s.general, 0);
  assert.equal(general, 200); // 600 wanted, scaled to the 200 left under the cap
  assert.equal(
    plan.reduce((n, s) => n + s.mcq, 0),
    100,
  );
  // Small uploads keep their full General targets.
  const small = planObjectiveSlots(mixObjectives(), mix);
  assert.deepEqual(
    small.map((s) => s.general),
    mixObjectives().map((o) => o.targetQuestions),
  );
});

test("packPlanItems splits heavy objectives and respects batch bounds", () => {
  const plan = planObjectiveSlots(
    [objective({ targetQuestions: 2 }), objective({ topic: "Other", targetQuestions: 1 })],
    mixOf(40, 9, false),
  );
  const batches = planCustomBatches(plan);
  const flat = batches.flat();
  assert.equal(
    flat.reduce((n, i) => n + i.mcq, 0),
    40,
  );
  assert.equal(
    flat.reduce((n, i) => n + i.short, 0),
    9,
  );
  for (const batch of batches) {
    assert.ok(batch.length <= 6);
    assert.ok(batch.reduce((n, i) => n + slotDemand(i), 0) <= 12);
  }
  assert.ok(batches.length >= Math.ceil(49 / 12));
});

test("applyMixToBatch drops switched-off types and holds exact types to their quota", () => {
  const mix = mixOf(5, "general", false);
  const items: PlanItem[] = [
    { objective: 0, general: 1, mcq: 2, short: 0, long: 0 },
    { objective: 1, general: 0, mcq: 1, short: 0, long: 0 },
  ];
  const records = [
    recordOf("mcq", 0, "m0a"),
    recordOf("long", 0, "l0"), // switched off
    recordOf("mcq", 0, "m0b"),
    recordOf("mcq", 0, "m0c"), // objective 0 already has its 2…
    recordOf("short", 0, "s0"), // general type, kept
    recordOf("mcq", 1, "m1"),
  ];
  const kept = applyMixToBatch(records, items, mix, { mcq: 0, short: 0, long: 0 });
  assert.deepEqual(
    kept.map((r) => r.questionText),
    ["m0a", "m0b", "s0", "m1"],
  );
  // The batch asked for 3 MCQs, but the exam only needs 1 more.
  const nearlyDone = applyMixToBatch(records, items, mix, { mcq: 4, short: 0, long: 0 });
  assert.equal(nearlyDone.filter((r) => r.type === "mcq").length, 1);
  // An MCQ written for the wrong objective still fills the batch's quota.
  const stray = applyMixToBatch(
    [recordOf("mcq", 7, "stray"), recordOf("mcq", 0, "m0")],
    items,
    mix,
    { mcq: 0, short: 0, long: 0 },
  );
  assert.equal(stray.length, 2);
  // General types are held to what's left under the 300 cap.
  const capped = applyMixToBatch(
    [recordOf("short", 0, "a"), recordOf("short", 0, "b")],
    items,
    mixOf(299, "general", false),
    { mcq: 299, short: 0, long: 0 },
  );
  assert.equal(capped.length, 1);
});

test("gap-fill and top-up plans target the right objectives", () => {
  const objectives = mixObjectives();
  const mix = mixOf(6, "general", false);
  const plan = planObjectiveSlots(objectives, mix);
  const counts = objectives.map((_, i) => (i === 2 || i === 4 ? 0 : 3));
  const gap = planGapFillItems(plan, counts, { mcq: 0, short: 0, long: 0 }, null);
  assert.deepEqual(
    gap.map((i) => i.objective),
    [2, 4],
  );
  assert.ok(
    gap.every((i) => i.mcq === 0),
    "no exact questions asked for once the count is met",
  );

  const weights = objectives.map((o) => o.targetQuestions);
  const rank = spreadRank(objectives);
  const load = objectives.map((_, i) => (i === 5 ? 0 : 4));
  const topUp = planTopUpItems(weights, rank, load, { mcq: 2, short: 1, long: 0 });
  assert.equal(
    topUp.reduce((n, i) => n + slotDemand(i), 0),
    3,
  );
  assert.equal(topUp[0]!.objective, 5, "the emptiest objective is asked first");
  const many = planTopUpItems(
    weights,
    rank,
    objectives.map(() => 0),
    { mcq: 50, short: 0, long: 0 },
  );
  assert.ok(many.length <= 6);
  assert.equal(
    many.reduce((n, i) => n + i.mcq, 0),
    12,
  );
});

test("finalizeCustomStatuses: left-out objectives stay pending, not unassessable", () => {
  const plan = [
    { general: 2, mcq: 0, short: 0, long: 0 },
    { general: 0, mcq: 1, short: 0, long: 0 },
    { general: 0, mcq: 0, short: 0, long: 0 },
    { general: 0, mcq: 2, short: 0, long: 0 },
  ];
  assert.deepEqual(finalizeCustomStatuses(plan, [1, 2, 3]), [
    "unassessable",
    "covered",
    "covered",
    "partial",
  ]);
});

test("custom batch prompt asks only for allowed types and exact numbers", () => {
  const prompt = buildQuestionBatchPrompt({
    objectives: [
      {
        index: 4,
        topic: "Renal",
        subtopic: null,
        objective: "Define AKI",
        bloom: null,
        target: 2,
        exact: { mcq: 3, short: 0, long: 0 },
      },
    ],
    sourceExcerpt: "AKI is…",
    types: { allowed: ["mcq", "short"], general: ["short"] },
    avoid: ["What is AKI?"],
  });
  assert.match(prompt, /Write ONLY these types: mcq, short\./);
  assert.match(prompt, /Never write a question of type long\./);
  assert.match(prompt, /#4 .*write 2 question\(s\) of type short \+ exactly 3 of type mcq/);
  assert.match(prompt, /ALREADY IN THE EXAM[^\n]*\n- What is AKI\?/);
  assert.doesNotMatch(prompt, /- long: structured/);
  assert.match(prompt, /- mcq: single best answer/);
});

// Simulates generation end to end with a fake model, to check exact counts are
// met even when the model over-delivers, writes switched-off types, or skips
// questions (which the top-up rounds must make good).
function simulate(mix: QuestionMix, dropEvery: number): Record<QuestionRecord["type"], number> {
  const objectives = mixObjectives();
  const stored: QuestionRecord[] = [];
  let serial = 0;
  const fakeModel = (items: PlanItem[]): QuestionRecord[] => {
    const out: QuestionRecord[] = [];
    const emit = (type: QuestionRecord["type"], o: number) => {
      serial += 1;
      if (dropEvery > 0 && serial % dropEvery === 0) return; // model skipped it
      out.push(recordOf(type, o, `q${serial} ${type} objective ${o} unique stem ${serial * 7919}`));
    };
    for (const item of items) {
      for (let k = 0; k < item.general; k += 1)
        emit(generalTypes(mix)[k % generalTypes(mix).length]!, item.objective);
      for (const t of ["mcq", "short", "long"] as const) {
        for (let k = 0; k < item[t]; k += 1) emit(t, item.objective);
      }
      emit("long", item.objective); // an unasked-for extra
      emit("mcq", item.objective); // and another
    }
    return out;
  };
  const store = (items: PlanItem[]) => {
    const have = countByType(stored);
    const kept = applyMixToBatch(fakeModel(items), items, mix, have);
    stored.push(...kept);
    return kept.length;
  };
  for (const batch of planCustomBatches(planObjectiveSlots(objectives, mix))) store(batch);
  const requested = objectives.map(() => 0);
  let stalls = 0;
  for (let round = 0; round < maxTopUpRounds(exactTotal(mix)); round += 1) {
    const shortfall = exactShortfall(mix, countByType(stored));
    if (shortfall.mcq + shortfall.short + shortfall.long === 0 || stalls >= 2) break;
    const counts = objectives.map((_, i) => stored.filter((q) => q.objectiveIndex === i).length);
    const items = planTopUpItems(
      objectives.map((o) => o.targetQuestions),
      spreadRank(objectives),
      counts.map((c, i) => c + requested[i]!),
      shortfall,
    );
    for (const item of items) requested[item.objective]! += slotDemand(item);
    stalls = store(items) > 0 ? 0 : stalls + 1;
  }
  return countByType(stored);
}

test("simulated generation hits exact counts and never includes switched-off types", () => {
  assert.deepEqual(simulate(mixOf(25, 7, false), 0), { mcq: 25, short: 7, long: 0 });
  // The model skips every 4th question: top-ups make up the difference.
  assert.deepEqual(simulate(mixOf(25, 7, false), 4), { mcq: 25, short: 7, long: 0 });
  assert.deepEqual(simulate(mixOf(false, false, 300), 3), { mcq: 0, short: 0, long: 300 });
  // Mixed: exact MCQs, General SAQs (target-sized), no LAQs.
  const mixed = simulate(mixOf(12, "general", false), 5);
  assert.equal(mixed.mcq, 12);
  assert.equal(mixed.long, 0);
  assert.ok(mixed.short > 0);
});

let failed = 0;
for (const entry of tests) {
  try {
    entry.run();
    console.log(`✓ ${entry.name}`);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${entry.name}`);
    console.error(error);
  }
}
if (failed) process.exitCode = 1;
else console.log(`\n${tests.length} Exam Generator tests passed.`);
