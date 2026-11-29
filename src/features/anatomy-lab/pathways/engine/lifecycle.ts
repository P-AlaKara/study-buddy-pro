import type { CompletionRule, EngineActivity, ValidationContext, ValidationResult } from "./types";
import { SUBMITTED } from "./types";
import { emptyResponse, isAnswerable, solutionOf, validate, type Response } from "./validate";

/**
 * Activity lifecycle (pure):
 *
 *   load → present instruction → await input → validate → feedback
 *        → retry / reveal solution / skip / continue → completion event
 *
 * Attempts live in temporary session state only. `complete` flips to true once and never back
 * (replaying a completed activity keeps it complete), so completion events are idempotent.
 */

export type Phase = "answering" | "correct" | "incorrect" | "revealed";

export interface AttemptState {
  response: Response | null;
  phase: Phase;
  /** Number of checks (submissions). */
  attempts: number;
  /** Result of the first submission, kept across retries (Test Yourself recap). */
  firstAttemptCorrect: boolean | null;
  /** Reached a correct answer without the solution being shown. */
  correctIndependently: boolean;
  hintsShown: number;
  solutionShown: boolean;
  result: ValidationResult | null;
  /** guided_camera_step: stops visited. */
  visited: string[];
  /** guided_reveal: layers revealed so far. */
  revealed: number;
  confirmed: boolean;
  skipped: boolean;
  /** clinical_case_chain: one attempt per question and the current question. */
  parts: AttemptState[];
  part: number;
  complete: boolean;
}

export type AttemptAction =
  | { type: "respond"; response: Response }
  | { type: "check" }
  | { type: "hint" }
  | { type: "reveal" }
  /** Back to answering after incorrect feedback; `clear` also empties the response. */
  | { type: "retry"; clear?: boolean }
  /** Start the item again from an empty response (completion and first-attempt result kept). */
  | { type: "reset" }
  | { type: "skip" }
  | { type: "confirm" }
  | { type: "visit"; stopId: string }
  | { type: "revealLayer" }
  | { type: "orientation"; ok: boolean }
  | { type: "nextPart" };

type Def = EngineActivity;

export function initialAttempt(def: Def): AttemptState {
  return {
    response: emptyResponse(def),
    phase: "answering",
    attempts: 0,
    firstAttemptCorrect: null,
    correctIndependently: false,
    hintsShown: 0,
    solutionShown: false,
    result: null,
    visited: [],
    revealed: 0,
    confirmed: false,
    skipped: false,
    parts:
      def.template === "clinical_case_chain" ? def.questions.map((q) => initialAttempt(q)) : [],
    part: 0,
    complete: false,
  };
}

/** A question in a case is resolved once it can no longer change the outcome. */
export function isResolved(rule: CompletionRule, s: AttemptState): boolean {
  if (rule === "submitted") return s.attempts > 0;
  return s.phase === "correct" || s.phase === "revealed";
}

export function canCheck(def: Def, s: AttemptState): boolean {
  if (def.template === "clinical_case_chain") {
    const q = def.questions[s.part];
    const p = s.parts[s.part];
    return !!q && !!p && canCheck({ ...q, completion: def.completion }, p);
  }
  return SUBMITTED.has(def.template) && s.phase === "answering" && isAnswerable(def, s.response);
}

/** "Show solution" is offered only after an appropriate attempt. */
export function canReveal(def: Def, s: AttemptState): boolean {
  if (def.template === "clinical_case_chain") {
    const q = def.questions[s.part];
    const p = s.parts[s.part];
    return !!q && !!p && canReveal({ ...q, completion: def.completion }, p);
  }
  if (!SUBMITTED.has(def.template) || def.completion === "submitted") return false;
  // Offered once there has been an attempt — also while the student is revising after it.
  return (
    (s.phase === "incorrect" || s.phase === "answering") &&
    s.attempts >= (def.solutionAfter ?? 1) &&
    !s.solutionShown
  );
}

function completeNow(def: Def, s: AttemptState): boolean {
  switch (def.template) {
    case "confirm":
      return s.confirmed;
    case "guided_camera_step":
      return s.confirmed && def.stops.every((st) => s.visited.includes(st.id));
    case "guided_reveal":
      return s.revealed >= def.layers.length;
    case "orientation_challenge":
      return s.phase === "correct" || s.phase === "revealed";
    case "clinical_case_chain":
      return s.parts.length > 0 && s.parts.every((p) => isResolved(def.completion, p));
    default:
      return isResolved(def.completion, s);
  }
}

export function attemptReducer(def: Def, ctx: ValidationContext) {
  const reduce = (s: AttemptState, a: AttemptAction): AttemptState => {
    // Clinical cases delegate to the current question, applying the case's completion rule.
    if (def.template === "clinical_case_chain" && a.type !== "nextPart" && a.type !== "skip") {
      const q = def.questions[s.part];
      const p = s.parts[s.part];
      if (!q || !p) return s;
      const sub = attemptReducer({ ...q, completion: def.completion }, ctx)(p, a);
      if (sub === p) return s;
      const parts = s.parts.map((x, i) => (i === s.part ? sub : x));
      return { ...s, parts };
    }
    switch (a.type) {
      case "respond":
        if (s.phase === "correct" || s.phase === "revealed") return s;
        // Changing an answer after incorrect feedback starts a new attempt.
        return { ...s, response: a.response, phase: "answering", result: null };
      case "check": {
        if (!canCheck(def, s)) return s;
        const result = validate(def, s.response, ctx);
        const first = s.attempts === 0;
        const submittedRule = def.completion === "submitted";
        return {
          ...s,
          attempts: s.attempts + 1,
          firstAttemptCorrect: s.firstAttemptCorrect ?? (first ? result.correct : null),
          correctIndependently: s.correctIndependently || (result.correct && !s.solutionShown),
          phase: result.correct ? "correct" : "incorrect",
          // Retrieval items show the correct response straight after submission.
          solutionShown: s.solutionShown || (submittedRule && !result.correct),
          result,
        };
      }
      case "hint": {
        const n = def.hints?.length ?? 0;
        if (s.hintsShown >= n) return s;
        return { ...s, hintsShown: s.hintsShown + 1 };
      }
      case "reveal":
        if (def.template === "orientation_challenge") {
          if (s.phase === "correct" || s.phase === "revealed") return s;
          return { ...s, phase: "revealed", solutionShown: true };
        }
        if (!canReveal(def, s)) return s;
        return { ...s, phase: "revealed", solutionShown: true, response: solutionOf(def) };
      case "retry":
        if (s.phase !== "incorrect") return s;
        return {
          ...s,
          phase: "answering",
          result: null,
          ...(a.clear ? { response: emptyResponse(def) } : {}),
        };
      case "reset":
        return {
          ...initialAttempt(def),
          firstAttemptCorrect: s.firstAttemptCorrect,
          complete: s.complete,
        };
      case "skip":
        return { ...s, skipped: true };
      case "confirm":
        return s.confirmed ? s : { ...s, confirmed: true };
      case "visit":
        return s.visited.includes(a.stopId) ? s : { ...s, visited: [...s.visited, a.stopId] };
      case "revealLayer":
        if (def.template !== "guided_reveal" || s.revealed >= def.layers.length) return s;
        return { ...s, revealed: s.revealed + 1 };
      case "orientation":
        if (def.template !== "orientation_challenge" || !a.ok) return s;
        if (s.phase === "correct" || s.phase === "revealed") return s;
        return {
          ...s,
          phase: "correct",
          attempts: s.attempts + 1,
          firstAttemptCorrect: s.firstAttemptCorrect ?? true,
          correctIndependently: true,
        };
      case "nextPart":
        if (def.template !== "clinical_case_chain") return s;
        if (!s.parts[s.part] || !isResolved(def.completion, s.parts[s.part]!)) return s;
        if (s.part >= def.questions.length - 1) return s;
        return { ...s, part: s.part + 1 };
    }
  };
  return (s: AttemptState, a: AttemptAction): AttemptState => {
    const next = reduce(s, a);
    if (next === s) return s;
    // Completion is sticky: once complete, replaying never removes it.
    const complete = s.complete || completeNow(def, next);
    return complete === next.complete ? next : { ...next, complete };
  };
}

/** True exactly when an action turned an incomplete attempt into a complete one. */
export const completedBy = (before: AttemptState, after: AttemptState) =>
  !before.complete && after.complete;
