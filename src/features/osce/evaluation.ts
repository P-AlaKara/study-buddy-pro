// StationEvaluation: the rubric-based marksheet every station type produces.
//
// Marks come only from explicit, authored rubric items (checklist weights,
// task rubric items and examiner viva marks). Guided answers are scored
// deterministically; AI-assessed items carry the verified quote that earned
// them and are flagged when the evaluator was uncertain. A pass/fail verdict is
// only attached when the station has an approved standard-set pass mark.
import type { ExaminerAnswer, FreeFormConsultationInteraction, OsceState } from "./engine.js";
import {
  examinerQuestionMarks,
  type ExaminerQuestion,
  type OsceInteractionFormat,
  type OsceMode,
  type OsceStation,
  type OsceStationType,
} from "./schema.js";

export type EvaluationItemStatus = "awarded" | "partial" | "missed" | "penalised";
export type EvidenceSource = "guided" | "free_form" | "voice" | "none";

export interface EvaluationItem {
  id: string;
  label: string;
  marksAwarded: number;
  marksAvailable: number;
  status: EvaluationItemStatus;
  evidence: string | null;
  source: EvidenceSource;
  uncertain: boolean;
  safetyCritical: boolean;
  feedback: string | null;
}

export interface EvaluationCriterion {
  id: string;
  label: string;
  kind: "task" | "viva" | "deduction";
  marksAwarded: number;
  marksAvailable: number;
  items: EvaluationItem[];
}

export interface EvaluationSafetyFlag {
  id: string;
  label: string;
  kind: "unsafe_action" | "critical_omission" | "review";
  detail?: string;
}

export type PracticeBand = "further_practice" | "developing" | "strong";

export interface StationEvaluation {
  version: 1;
  stationId: string;
  stationType: OsceStationType;
  title: string;
  mode: OsceMode;
  format: OsceInteractionFormat;
  formatsUsed: OsceInteractionFormat[];
  /** Guided prompts, nudges or hints were used, so the attempt was assisted. */
  assisted: boolean;
  marksAwarded: number;
  marksAvailable: number;
  percent: number;
  practiceBand: PracticeBand;
  /** Only present when the station has an approved pass mark. */
  rating: { label: string } | null;
  criteria: EvaluationCriterion[];
  strengths: string[];
  missed: string[];
  suggestions: string[];
  reasoning: string[];
  safetyFlags: EvaluationSafetyFlag[];
  uncertainCount: number;
  viva: { answered: number; total: number; endReason: string | null };
}

export const PRACTICE_BAND_LABELS: Record<PracticeBand, string> = {
  further_practice: "Further practice recommended",
  developing: "Good progress — keep refining",
  strong: "Strong performance",
};

export const FORMAT_LABELS: Record<OsceInteractionFormat, string> = {
  guided: "Guided",
  free_form: "Free-form",
  voice: "Live voice",
};

export function roundMarks(value: number): number {
  return Math.round(value * 10) / 10;
}

export function practiceBand(percent: number): PracticeBand {
  if (percent >= 75) return "strong";
  if (percent >= 50) return "developing";
  return "further_practice";
}

export function sumCriteria(criteria: EvaluationCriterion[]): {
  awarded: number;
  available: number;
} {
  const available = criteria.reduce((sum, criterion) => sum + criterion.marksAvailable, 0);
  const awarded = criteria.reduce((sum, criterion) => sum + criterion.marksAwarded, 0);
  return { awarded: roundMarks(Math.max(0, awarded)), available: roundMarks(available) };
}

export function itemStatus(awarded: number, available: number): EvaluationItemStatus {
  if (available <= 0) return "missed";
  if (awarded >= available - 0.001) return "awarded";
  if (awarded > 0) return "partial";
  return "missed";
}

/** Viva marksheet rows shared by both engines. */
export function vivaCriterion(
  questions: ExaminerQuestion[],
  answers: ExaminerAnswer[],
  revealExplanations = true,
): EvaluationCriterion {
  const items = questions.map((question): EvaluationItem => {
    const answer = answers.find((entry) => entry.questionId === question.id);
    const available = examinerQuestionMarks(question);
    const awarded = answer ? roundMarks((answer.scorePercent / 100) * available) : 0;
    const selected = answer?.selectedOptionIds.length
      ? question.options
          .filter((option) => answer.selectedOptionIds.includes(option.id))
          .map((option) => option.text)
          .join("; ")
      : null;
    const text = answer?.responseText
      ? [answer.responseText, answer.followUpText].filter(Boolean).join(" … ")
      : null;
    return {
      id: question.id,
      label: question.prompt,
      marksAwarded: awarded,
      marksAvailable: available,
      status: itemStatus(awarded, available),
      evidence: answer?.unanswered ? null : (text ?? selected),
      source: answer?.responseText ? "free_form" : answer && !answer.unanswered ? "guided" : "none",
      uncertain: Boolean(answer?.uncertain),
      safetyCritical: question.focus === "safety",
      feedback: answer?.unanswered
        ? "Not answered before the viva ended."
        : (answer?.feedback ?? (revealExplanations ? question.explanation : null)),
    };
  });
  return {
    id: "examiner_viva",
    label: "Examiner viva",
    kind: "viva",
    marksAwarded: roundMarks(items.reduce((sum, item) => sum + item.marksAwarded, 0)),
    marksAvailable: roundMarks(items.reduce((sum, item) => sum + item.marksAvailable, 0)),
    items,
  };
}

export function vivaReasoning(questions: ExaminerQuestion[], answers: ExaminerAnswer[]): string[] {
  return questions
    .filter((question) => {
      const answer = answers.find((entry) => entry.questionId === question.id);
      return !answer || answer.scorePercent < 100;
    })
    .map((question) => {
      const answer = answers.find((entry) => entry.questionId === question.id);
      return answer?.feedback && answer.responseText
        ? `${answer.feedback} ${question.explanation}`
        : question.explanation;
    })
    .slice(0, 3);
}

function uniqueText(values: string[], limit: number): string[] {
  return values.filter((value, index) => values.indexOf(value) === index).slice(0, limit);
}

function conversationFormats(state: OsceState): OsceInteractionFormat[] {
  const used = new Set<OsceInteractionFormat>();
  for (const interaction of state.interactions) {
    if (interaction.source === "guided") used.add("guided");
    if (interaction.source === "free_form") used.add("free_form");
    if (interaction.source === "voice") used.add("voice");
  }
  if (!used.size) used.add(state.format ?? "guided");
  return [...used];
}

function conversationEvidence(
  state: OsceState,
  station: OsceStation,
  itemId: string,
): { evidence: string | null; source: EvidenceSource; uncertain: boolean } {
  const achievement = state.checklistAchievements[itemId];
  if (!achievement) return { evidence: null, source: "none", uncertain: false };
  const ai = state.aiEvidence?.[itemId];
  if (achievement.cardId.startsWith("voice:")) {
    return { evidence: ai?.quote ?? null, source: "voice", uncertain: Boolean(ai?.uncertain) };
  }
  if (achievement.cardId.startsWith("freeform:")) {
    const interaction = state.interactions.find(
      (entry): entry is FreeFormConsultationInteraction =>
        entry.source === "free_form" && `freeform:${entry.id}` === achievement.cardId,
    );
    return {
      evidence: ai?.quote ?? interaction?.studentText ?? null,
      source: "free_form",
      uncertain: Boolean(ai?.uncertain),
    };
  }
  return {
    evidence: station.cards.find((card) => card.id === achievement.cardId)?.label ?? null,
    source: "guided",
    uncertain: false,
  };
}

/** Marksheet for History Taking and Communication & Counselling stations. */
export function evaluateConversationAttempt(
  state: OsceState,
  station: OsceStation,
  ratingLabel: string | null = null,
): StationEvaluation {
  const penalised = new Set(state.checklistPenalties.map((penalty) => penalty.checklistItemId));
  const criteria: EvaluationCriterion[] = station.rubricDomains.map((domain) => {
    const items = station.checklist
      .filter((item) => item.domain === domain.id)
      .map((item): EvaluationItem => {
        const achieved = Boolean(state.checklistAchievements[item.id]);
        const lost = penalised.has(item.id);
        const awarded = achieved && !lost ? item.weight : 0;
        const evidence = conversationEvidence(state, station, item.id);
        return {
          id: item.id,
          label: item.label,
          marksAwarded: awarded,
          marksAvailable: item.weight,
          status: lost ? "penalised" : itemStatus(awarded, item.weight),
          evidence: evidence.evidence,
          source: evidence.source,
          uncertain: evidence.uncertain,
          safetyCritical: item.criticalFailIfMissing,
          feedback: awarded ? null : item.coachingLine,
        };
      });
    return {
      id: domain.id,
      label: domain.label,
      kind: "task",
      marksAwarded: roundMarks(items.reduce((sum, item) => sum + item.marksAwarded, 0)),
      marksAvailable: roundMarks(items.reduce((sum, item) => sum + item.marksAvailable, 0)),
      items,
    };
  });
  criteria.push(vivaCriterion(station.examinerQuestions, state.examinerAnswers));
  const nudgeCost = state.nudgesUsed.reduce((sum, nudge) => sum + nudge.pointCost, 0);
  if (nudgeCost > 0) {
    criteria.push({
      id: "practice_nudges",
      label: "Practice nudges",
      kind: "deduction",
      marksAwarded: -nudgeCost,
      marksAvailable: 0,
      items: state.nudgesUsed.map((nudge, index) => ({
        id: `nudge_${index + 1}`,
        label: `Nudge ${nudge.tier} used`,
        marksAwarded: -nudge.pointCost,
        marksAvailable: 0,
        status: "penalised",
        evidence: nudge.text,
        source: "guided",
        uncertain: false,
        safetyCritical: false,
        feedback: null,
      })),
    });
  }

  const totals = sumCriteria(criteria);
  const percent = totals.available ? Math.round((totals.awarded / totals.available) * 100) : 0;
  const taskItems = criteria
    .filter((criterion) => criterion.kind === "task")
    .flatMap((c) => c.items);
  const checklistById = new Map(station.checklist.map((item) => [item.id, item]));
  const missedItems = taskItems
    .filter((item) => item.status !== "awarded")
    .sort(
      (left, right) =>
        Number(right.safetyCritical) - Number(left.safetyCritical) ||
        Number(right.status === "penalised") - Number(left.status === "penalised") ||
        right.marksAvailable - left.marksAvailable,
    );
  const formatsUsed = conversationFormats(state);
  const uncertainCount =
    taskItems.filter((item) => item.uncertain).length +
    state.examinerAnswers.filter((answer) => answer.uncertain).length +
    (state.unverifiedEvidence?.length ?? 0);

  return {
    version: 1,
    stationId: station.id,
    stationType: station.type,
    title: station.title,
    mode: state.mode,
    format: state.format ?? (formatsUsed.includes("free_form") ? "free_form" : "guided"),
    formatsUsed,
    assisted: formatsUsed.includes("guided") || state.nudgesUsed.length > 0,
    marksAwarded: totals.awarded,
    marksAvailable: totals.available,
    percent,
    practiceBand: practiceBand(percent),
    rating: station.standardSetting.passMarkApproved && ratingLabel ? { label: ratingLabel } : null,
    criteria,
    strengths: uniqueText(
      taskItems
        .filter((item) => item.status === "awarded")
        .sort((left, right) => right.marksAvailable - left.marksAvailable)
        .map((item) => item.label),
      4,
    ),
    missed: uniqueText(
      missedItems.map((item) => item.label),
      6,
    ),
    suggestions: uniqueText(
      missedItems.map((item) => checklistById.get(item.id)?.coachingLine ?? "").filter(Boolean),
      3,
    ),
    reasoning: vivaReasoning(station.examinerQuestions, state.examinerAnswers),
    safetyFlags: state.criticalFailIds.flatMap((id) => {
      const failure = station.criticalFails.find((entry) => entry.id === id);
      return failure
        ? [
            {
              id,
              label: failure.label,
              kind: failure.trigger === "action" ? "unsafe_action" : "critical_omission",
            } satisfies EvaluationSafetyFlag,
          ]
        : [];
    }),
    uncertainCount,
    viva: {
      answered: state.examinerAnswers.filter((answer) => !answer.unanswered).length,
      total: station.examinerQuestions.length,
      endReason: state.vivaEndReason ?? null,
    },
  };
}
