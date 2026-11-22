// Contextual Practice hints, built only from authored station content and the
// student's progress (no AI), so Guided attempts get hints offline and AI
// formats have a grounded fallback.
//
// Conversation stations: point at the next useful thing the student has not
// done yet — a pending patient question, a cue they haven't picked up, then the
// model consultation order — and never at something already covered or
// already hinted. Task stations: the authored hint for the current section, or
// the next section the student hasn't completed.
import { completedCardIds, getAvailableCards, type OsceState } from "./engine.js";
import { POOR_TECHNIQUE_STYLES, type OsceCard, type OsceStation } from "./schema.js";
import { MAX_TASK_HINTS, type TaskState } from "./task-engine.js";
import type { OsceTaskStation } from "./task-schema.js";

/** Hints (or Learn coach tips) per attempt. */
export const MAX_HINTS_PER_ATTEMPT = 3;

export interface ConversationHint {
  /** Short label for the area the hint is about (e.g. "History of symptom"). */
  focus: string;
  text: string;
  /** The card the hint suggests, if any (recorded so it isn't suggested twice). */
  cardId: string | null;
}

export interface TaskHint {
  sectionId: string;
  focus: string;
  text: string;
}

const poorStyles = new Set<string>(POOR_TECHNIQUE_STYLES);

function suggestion(card: OsceCard): string {
  const kind = card.inputKind ?? (card.label.trim().endsWith("?") ? "question" : "statement");
  if (kind === "question") return `Consider asking: “${card.label}”`;
  if (kind === "clinical_action") return `Consider: ${card.label}`;
  return `Consider saying something like: “${card.label}”`;
}

function compose(lead: string, card: OsceCard): string {
  return `${lead}\n${suggestion(card)}`;
}

export function conversationHint(state: OsceState, station: OsceStation): ConversationHint | null {
  if (state.phase !== "room" || state.status !== "active") return null;

  if (state.curveball.status === "pending") {
    return {
      focus: "The patient's question",
      text: "Your patient has just asked you something directly. Acknowledge it honestly and with empathy before moving on, and avoid false reassurance.",
      cardId: null,
    };
  }

  const available = getAvailableCards(state, station);
  const availableIds = new Set(available.map((card) => card.id));
  const completed = completedCardIds(state);
  const hinted = new Set(state.nudgesUsed.map((nudge) => nudge.cardId).filter(Boolean));
  const achieved = (itemId: string) => Boolean(state.checklistAchievements[itemId]);
  const cardById = (id: string) => station.cards.find((card) => card.id === id);
  const categoryLabel = (id: string) =>
    station.categories.find((entry) => entry.id === id)?.label ?? "Next step";
  const useful = (card: OsceCard) =>
    availableIds.has(card.id) &&
    !completed.has(card.id) &&
    !hinted.has(card.id) &&
    !poorStyles.has(card.style) &&
    card.satisfies.some((itemId) => !achieved(itemId));
  // Only the suggested wording, never the checklist coaching line: those are
  // written for the debrief and some carry the reasoning (or a differential)
  // the station is testing.
  const fromCard = (card: OsceCard): ConversationHint => ({
    focus: categoryLabel(card.category),
    text: suggestion(card),
    cardId: card.id,
  });

  // A cue the patient has just given, while it can still be picked up.
  for (const cueState of state.cueStates) {
    if (cueState.status !== "active" || cueState.actionsRemaining <= 0) continue;
    const cue = station.cues.find((entry) => entry.id === cueState.cueId);
    const card = cue ? cardById(cue.idealResponseCardId) : undefined;
    if (!cue || !card || !availableIds.has(card.id) || hinted.has(card.id)) continue;
    return {
      focus: cue.type === "emotional" ? "A cue from your patient" : "Something worth exploring",
      text: compose(
        cue.type === "emotional"
          ? "Your patient has just shown how they feel. Acknowledge it before you change topic."
          : "Your patient has just mentioned something worth exploring. Follow it up before you change topic.",
        card,
      ),
      cardId: card.id,
    };
  }

  // The next step of the model consultation the student hasn't covered.
  for (const step of station.modelRun) {
    const card = cardById(step.cardId);
    if (card && useful(card)) return fromCard(card);
  }

  // Otherwise the most valuable checklist item still open.
  const missing = station.checklist
    .filter((item) => !achieved(item.id))
    .sort((left, right) => right.weight - left.weight);
  for (const item of missing) {
    const card = available.find((entry) => useful(entry) && entry.satisfies.includes(item.id));
    if (card) return fromCard(card);
  }
  return null;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** A section the student has finished (Guided) or written a real answer for (Free-form). */
function sectionCovered(
  state: TaskState,
  station: OsceTaskStation,
  sectionId: string,
  drafts: Record<string, string>,
): boolean {
  if (state.format === "guided") {
    return station.rubric.items
      .filter((item) => item.sectionId === sectionId)
      .every((item) => Boolean(state.guidedAnswers[item.id]));
  }
  return wordCount(drafts[sectionId] ?? state.freeText[sectionId]?.text ?? "") >= 12;
}

export function taskHint(
  state: TaskState,
  station: OsceTaskStation,
  drafts: Record<string, string> = {},
): TaskHint | null {
  if (state.phase !== "task" || state.status !== "active") return null;
  if (state.hintsUsed.length >= MAX_TASK_HINTS) return null;
  const hinted = new Set(state.hintsUsed.map((hint) => hint.sectionId));
  const current = station.sections.find((section) => section.id === state.activeSectionId);
  const ordered = [
    ...(current ? [current] : []),
    ...station.sections.filter((section) => section.id !== current?.id),
  ];
  const section = ordered.find(
    (entry) => !hinted.has(entry.id) && !sectionCovered(state, station, entry.id, drafts),
  );
  return section ? { sectionId: section.id, focus: section.label, text: section.hint } : null;
}
