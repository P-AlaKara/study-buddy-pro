// Structured-output schemas and evidence validation for OSCE AI marking.
//
// Model output is never trusted directly: every ID must exist in the authored
// station, and every awarded mark must quote words that genuinely appear in the
// student's own answer or spoken turn. Unverifiable awards are dropped and
// reported as "unverified" so the debrief can flag them. Pure (no network).
import { z } from "zod";
import type {
  ExaminerTextGrade,
  VoiceConsultationEvaluation,
  VoiceTranscriptTurn,
} from "../engine.js";
import {
  examinerMarkingPoints,
  examinerQuestionMarks,
  OSCE_INTERACTION_RATINGS,
  type ExaminerQuestion,
  type OsceStation,
} from "../schema.js";
import type { TaskAiEvaluation } from "../task-engine.js";
import type { OsceTaskStation } from "../task-schema.js";

const id = z.string().trim().min(1).max(120);
const quote = z.string().trim().max(600);

export const voiceEvaluationOutputSchema = z.object({
  awards: z
    .array(
      z.object({ itemId: id, turn: z.number().int(), quote, confidence: z.enum(["high", "low"]) }),
    )
    .max(120),
  penalties: z.array(z.object({ itemId: id, turn: z.number().int(), quote })).max(60),
  turnRatings: z
    .array(z.object({ turn: z.number().int(), rating: z.enum(OSCE_INTERACTION_RATINGS) }))
    .max(300),
  factsDisclosed: z.array(id).max(120),
  matchedCardIds: z.array(id).max(150),
  cues: z
    .array(
      z.object({
        cueId: id,
        raisedAtTurn: z.number().int(),
        pickedUpAtTurn: z.number().int().nullable(),
      }),
    )
    .max(12),
  curveball: z.object({ askedAtTurn: z.number().int().nullable(), responseCardId: id.nullable() }),
});
export type VoiceEvaluationOutput = z.infer<typeof voiceEvaluationOutputSchema>;

export const taskEvaluationOutputSchema = z.object({
  items: z
    .array(
      z.object({
        itemId: id,
        award: z.enum(["full", "partial", "none"]),
        sectionId: id.nullable(),
        quote: quote.nullable(),
        confidence: z.enum(["high", "low"]),
        feedback: z.string().trim().max(400),
      }),
    )
    .max(60),
  unsafeStatements: z.array(z.object({ quote, concern: z.string().trim().min(1).max(240) })).max(6),
});
export type TaskEvaluationOutput = z.infer<typeof taskEvaluationOutputSchema>;

export const vivaGradeOutputSchema = z.object({
  awardedPointIds: z.array(id).max(20),
  evidence: z.array(z.object({ pointId: id, quote })).max(20),
  confidence: z.enum(["high", "low"]),
  feedback: z.string().trim().max(500),
  followUp: z.string().trim().max(260).nullable(),
});
export type VivaGradeOutput = z.infer<typeof vivaGradeOutputSchema>;

export function normaliseForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * "exact": the normalised quote appears verbatim. "close": at least 85% of a
 * 3+ word quote's words appear in order-insensitive form (transcription drift),
 * which is accepted but flagged as uncertain. "none": not evidenced.
 */
export function quoteMatch(quoteText: string, haystack: string): "exact" | "close" | "none" {
  const needle = normaliseForMatch(quoteText);
  if (!needle) return "none";
  const words = needle.split(" ");
  if (words.length < 2 && needle.length < 6) return "none";
  const text = normaliseForMatch(haystack);
  if (text.includes(needle)) return "exact";
  if (words.length < 3) return "none";
  const available = new Set(text.split(" "));
  const hits = words.filter((word) => available.has(word)).length;
  return hits / words.length >= 0.85 ? "close" : "none";
}

/** Validate a voice-transcript evaluation against the station and transcript. */
export function validateVoiceEvaluation(
  output: VoiceEvaluationOutput,
  station: OsceStation,
  transcript: VoiceTranscriptTurn[],
  options: { evaluationId: string; elapsedSeconds: number; endConsultation: boolean },
): VoiceConsultationEvaluation {
  const turns = new Map(transcript.map((turn) => [turn.turn, turn]));
  const studentTurns = transcript.filter((turn) => turn.speaker === "student");
  const checklistIds = new Set(station.checklist.map((item) => item.id));
  const unverified: VoiceConsultationEvaluation["unverified"] = [];

  const locate = (
    turn: number,
    text: string,
  ): { turn: number; match: "exact" | "close" } | null => {
    const stated = turns.get(turn);
    if (stated?.speaker === "student") {
      const match = quoteMatch(text, stated.text);
      if (match !== "none") return { turn, match };
    }
    for (const candidate of studentTurns) {
      const match = quoteMatch(text, candidate.text);
      if (match !== "none") return { turn: candidate.turn, match };
    }
    return null;
  };

  const awards: VoiceConsultationEvaluation["awards"] = [];
  for (const award of output.awards) {
    if (!checklistIds.has(award.itemId)) continue;
    if (awards.some((entry) => entry.itemId === award.itemId)) continue;
    const found = locate(award.turn, award.quote);
    if (!found) {
      unverified.push({
        itemId: award.itemId,
        reason: "The quoted evidence was not found in your spoken turns.",
      });
      continue;
    }
    awards.push({
      itemId: award.itemId,
      turn: found.turn,
      quote: award.quote.slice(0, 300),
      uncertain: award.confidence === "low" || found.match === "close",
    });
  }

  const penalties: VoiceConsultationEvaluation["penalties"] = [];
  for (const penalty of output.penalties) {
    if (!checklistIds.has(penalty.itemId)) continue;
    const found = locate(penalty.turn, penalty.quote);
    if (found?.match === "exact") {
      penalties.push({
        itemId: penalty.itemId,
        turn: found.turn,
        quote: penalty.quote.slice(0, 300),
      });
    }
  }

  const studentTurnIds = new Set(studentTurns.map((turn) => turn.turn));
  const ratedTurns = new Set<number>();
  const turnRatings = output.turnRatings.filter((entry) => {
    if (!studentTurnIds.has(entry.turn) || ratedTurns.has(entry.turn)) return false;
    ratedTurns.add(entry.turn);
    return true;
  });

  const factIds = new Set(Object.keys(station.facts));
  const cardIds = new Set(station.cards.map((card) => card.id));
  const cueIds = new Set(station.cues.map((cue) => cue.id));
  const cues: VoiceConsultationEvaluation["cues"] = [];
  for (const cue of output.cues) {
    if (!cueIds.has(cue.cueId) || cues.some((entry) => entry.cueId === cue.cueId)) continue;
    if (turns.get(cue.raisedAtTurn)?.speaker !== "patient") continue;
    const picked =
      cue.pickedUpAtTurn !== null &&
      turns.get(cue.pickedUpAtTurn)?.speaker === "student" &&
      cue.pickedUpAtTurn > cue.raisedAtTurn
        ? cue.pickedUpAtTurn
        : null;
    cues.push({ cueId: cue.cueId, raisedAtTurn: cue.raisedAtTurn, pickedUpAtTurn: picked });
  }

  const askedAtTurn =
    output.curveball.askedAtTurn !== null &&
    turns.get(output.curveball.askedAtTurn)?.speaker === "patient"
      ? output.curveball.askedAtTurn
      : null;
  const responseCardId =
    askedAtTurn !== null &&
    output.curveball.responseCardId &&
    station.curveball.responseCardIds.includes(output.curveball.responseCardId)
      ? output.curveball.responseCardId
      : null;

  return {
    evaluationId: options.evaluationId,
    transcript,
    elapsedSeconds: options.elapsedSeconds,
    awards,
    penalties,
    turnRatings,
    factsDisclosed: [...new Set(output.factsDisclosed.filter((fact) => factIds.has(fact)))],
    matchedCardIds: [...new Set(output.matchedCardIds.filter((card) => cardIds.has(card)))],
    cues,
    curveball: { askedAtTurn, responseCardId },
    unverified,
    endConsultation: options.endConsultation,
  };
}

/** Validate written-answer marking for a task station. */
export function validateTaskEvaluation(
  output: TaskEvaluationOutput,
  station: OsceTaskStation,
  answers: Record<string, string>,
  evaluationId: string,
): TaskAiEvaluation {
  const allText = Object.values(answers).join("\n");
  const items: TaskAiEvaluation["items"] = station.rubric.items.map((item) => {
    const raw = output.items.find((entry) => entry.itemId === item.id);
    if (!raw || raw.award === "none") {
      return {
        itemId: item.id,
        award: "none",
        quote: null,
        uncertain: raw?.confidence === "low",
        feedback: raw?.feedback || item.guided.explanation,
      };
    }
    const preferred = answers[item.sectionId] ?? "";
    const match = raw.quote ? quoteMatch(raw.quote, preferred) : "none";
    const fallback = raw.quote && match === "none" ? quoteMatch(raw.quote, allText) : match;
    if (!raw.quote || fallback === "none") {
      return {
        itemId: item.id,
        award: "none",
        quote: null,
        uncertain: true,
        feedback: "Possible evidence could not be verified in your written answer.",
      };
    }
    return {
      itemId: item.id,
      award: raw.award,
      quote: raw.quote.slice(0, 300),
      uncertain: raw.confidence === "low" || fallback === "close",
      feedback: raw.feedback,
    };
  });
  const unsafeStatements = output.unsafeStatements
    .filter((statement) => quoteMatch(statement.quote, allText) === "exact")
    .map((statement) => ({ quote: statement.quote.slice(0, 300), concern: statement.concern }));
  return { evaluationId, items, unsafeStatements };
}

function nGrams(value: string, size: number): Set<string> {
  const words = normaliseForMatch(value).split(" ").filter(Boolean);
  const grams = new Set<string>();
  for (let index = 0; index + size <= words.length; index += 1) {
    grams.add(words.slice(index, index + size).join(" "));
  }
  return grams;
}

/** True when a proposed follow-up repeats wording from the answer key. */
export function followUpLeaksAnswer(followUp: string, question: ExaminerQuestion): boolean {
  const followGrams = nGrams(followUp, 3);
  const keyTexts = [
    ...examinerMarkingPoints(question).map((point) => point.text),
    ...question.options.filter((option) => option.correct).map((option) => option.text),
  ];
  return keyTexts.some((text) => [...nGrams(text, 3)].some((gram) => followGrams.has(gram)));
}

/** Validate and score a free-text viva answer. Marks come only from verified points. */
export function validateVivaGrade(
  output: VivaGradeOutput,
  question: ExaminerQuestion,
  input: {
    answer: string;
    followUpPrompt: string | null;
    followUpAnswer: string | null;
    allowFollowUp: boolean;
  },
): ExaminerTextGrade & { proposedFollowUp: string | null } {
  const points = examinerMarkingPoints(question);
  const combined = [input.answer, input.followUpAnswer ?? ""].join("\n");
  const evidence: ExaminerTextGrade["evidence"] = [];
  let close = false;
  for (const pointId of new Set(output.awardedPointIds)) {
    if (!points.some((point) => point.id === pointId)) continue;
    const entry = output.evidence.find((candidate) => candidate.pointId === pointId);
    const match = entry ? quoteMatch(entry.quote, combined) : "none";
    if (!entry || match === "none") continue;
    if (match === "close") close = true;
    evidence.push({ pointId, quote: entry.quote.slice(0, 300) });
  }
  const awardedPointIds = evidence.map((entry) => entry.pointId);
  const marksAwarded = Math.min(
    examinerQuestionMarks(question),
    points
      .filter((point) => awardedPointIds.includes(point.id))
      .reduce((sum, point) => sum + point.marks, 0),
  );
  const unawarded = points.some((point) => !awardedPointIds.includes(point.id));
  const candidateFollowUp = output.followUp?.trim() ?? null;
  const proposedFollowUp =
    input.allowFollowUp &&
    unawarded &&
    candidateFollowUp &&
    candidateFollowUp.endsWith("?") &&
    candidateFollowUp.length <= 200 &&
    !followUpLeaksAnswer(candidateFollowUp, question)
      ? candidateFollowUp
      : null;
  return {
    questionId: question.id,
    responseText: input.answer,
    followUpPrompt: input.followUpPrompt,
    followUpText: input.followUpAnswer,
    awardedPointIds,
    evidence,
    feedback: output.feedback || question.explanation,
    uncertain: output.confidence === "low" || close,
    marksAwarded: Math.round(marksAwarded * 10) / 10,
    proposedFollowUp,
  };
}
