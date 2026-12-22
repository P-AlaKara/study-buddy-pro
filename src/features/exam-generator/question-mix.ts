// The question types and counts a student picks for a new exam: MCQs, SAQs and
// LAQs, each on or off, and each either "general" (the system sizes it to the
// material, as every exam did before this setting existed) or an exact number.
//
// Pure module (zod only), shared by the upload screen, the server function and
// the generation worker, and unit-tested in scripts/test-exams.ts.
import { z } from "zod";
import type { QuestionType } from "./types";

/** The most questions a student can ask for. */
export const MAX_EXAM_QUESTIONS = 300;

export const QUESTION_TYPES: readonly QuestionType[] = ["mcq", "short", "long"];

export const QUESTION_TYPE_LABELS: Record<
  QuestionType,
  { plural: string; description: string; promptName: string }
> = {
  mcq: {
    plural: "MCQs",
    description: "Multiple choice, single best answer",
    promptName: "mcq",
  },
  short: {
    plural: "SAQs",
    description: "Short answer: define, list, outline",
    promptName: "short",
  },
  long: {
    plural: "LAQs",
    description: "Long answer: explain, compare, discuss",
    promptName: "long",
  },
};

export type QuestionCount = "general" | number;
export interface QuestionTypeSetting {
  enabled: boolean;
  count: QuestionCount;
}
export type QuestionMix = Record<QuestionType, QuestionTypeSetting>;
export type TypeCounts = Record<QuestionType, number>;

export const DEFAULT_QUESTION_MIX: QuestionMix = {
  mcq: { enabled: true, count: "general" },
  short: { enabled: true, count: "general" },
  long: { enabled: true, count: "general" },
};

export function zeroCounts(): TypeCounts {
  return { mcq: 0, short: 0, long: 0 };
}

/** Every type on and sized by the system: the original, unchanged behaviour. */
export function isDefaultMix(mix: QuestionMix): boolean {
  return QUESTION_TYPES.every((t) => mix[t].enabled && mix[t].count === "general");
}

export function enabledTypes(mix: QuestionMix): QuestionType[] {
  return QUESTION_TYPES.filter((t) => mix[t].enabled);
}

/** Enabled types whose count the system decides. */
export function generalTypes(mix: QuestionMix): QuestionType[] {
  return QUESTION_TYPES.filter((t) => mix[t].enabled && mix[t].count === "general");
}

function isValidCount(count: QuestionCount): count is number {
  return typeof count === "number" && Number.isInteger(count) && count >= 1;
}

/** The exact number asked for each enabled type (0 for general or off types). */
export function exactCounts(mix: QuestionMix): TypeCounts {
  const out = zeroCounts();
  for (const t of QUESTION_TYPES) {
    const { enabled, count } = mix[t];
    if (enabled && isValidCount(count)) out[t] = count;
  }
  return out;
}

export function exactTotal(mix: QuestionMix): number {
  const counts = exactCounts(mix);
  return counts.mcq + counts.short + counts.long;
}

/**
 * How many questions the general types may add when some types have exact
 * counts: whatever is left under the cap. null = no limit, which is the case
 * when nothing has an exact count (the original, uncapped behaviour).
 */
export function generalBudget(mix: QuestionMix): number | null {
  const total = exactTotal(mix);
  if (total === 0) return null;
  return Math.max(0, MAX_EXAM_QUESTIONS - total);
}

export interface MixIssue {
  /** The type the problem belongs to, or null for the whole selection. */
  type: QuestionType | null;
  message: string;
}

/** Everything wrong with a selection; empty when it can be used. */
export function validateQuestionMix(mix: QuestionMix): MixIssue[] {
  const issues: MixIssue[] = [];
  const enabled = enabledTypes(mix);
  if (enabled.length === 0) {
    issues.push({ type: null, message: "Choose at least one question type." });
    return issues;
  }
  for (const t of enabled) {
    const { count } = mix[t];
    if (count !== "general" && !isValidCount(count)) {
      issues.push({ type: t, message: "Enter a whole number of 1 or more." });
    }
  }
  const total = exactTotal(mix);
  if (total > MAX_EXAM_QUESTIONS) {
    issues.push({
      type: null,
      message: `That’s ${total} questions. An exam can have at most ${MAX_EXAM_QUESTIONS}.`,
    });
  } else if (total === MAX_EXAM_QUESTIONS && generalTypes(mix).length > 0) {
    issues.push({
      type: null,
      message: `Your exact counts already reach ${MAX_EXAM_QUESTIONS}, the most an exam can have, so there’s no room for General types. Lower a count, or give every type an exact number.`,
    });
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Form state on the upload screen. Counts are kept as typed text so a student
// can clear the box and type a new number; draftToMix turns it into a mix that
// validateQuestionMix can judge.
// ---------------------------------------------------------------------------
export type CountMode = "general" | "exact";
export interface TypeDraft {
  enabled: boolean;
  mode: CountMode;
  value: string;
}
export type QuestionMixDraft = Record<QuestionType, TypeDraft>;

/** Pre-filled when a student switches a type from General to an exact count. */
export const SUGGESTED_EXACT_COUNT = 10;

export const DEFAULT_MIX_DRAFT: QuestionMixDraft = {
  mcq: { enabled: true, mode: "general", value: "" },
  short: { enabled: true, mode: "general", value: "" },
  long: { enabled: true, mode: "general", value: "" },
};

/** A whole number from typed text, or NaN for anything else ("", "2.5", "-1", "1e2"). */
export function parseCount(value: string): number {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export function draftToMix(draft: QuestionMixDraft): QuestionMix {
  const out = {} as QuestionMix;
  for (const t of QUESTION_TYPES) {
    const d = draft[t];
    out[t] = {
      enabled: d.enabled,
      count: d.mode === "general" ? "general" : parseCount(d.value),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Server side: the mix arrives as JSON in the upload form.
// ---------------------------------------------------------------------------
const settingSchema = z.object({
  enabled: z.boolean(),
  count: z.union([z.literal("general"), z.number()]),
});
export const questionMixSchema = z.object({
  mcq: settingSchema,
  short: settingSchema,
  long: settingSchema,
});

/**
 * Parse and validate a submitted mix. Missing input means the default (an
 * older client, or a form without the setting). Types that are off have their
 * count reset to general, since it no longer means anything.
 */
export function parseQuestionMix(
  raw: unknown,
): { ok: true; mix: QuestionMix } | { ok: false; message: string } {
  if (raw == null || raw === "") return { ok: true, mix: DEFAULT_QUESTION_MIX };
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, message: "Your question type settings couldn’t be read." };
    }
  }
  const parsed = questionMixSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, message: "Your question type settings couldn’t be read." };
  }
  const mix = {} as QuestionMix;
  for (const t of QUESTION_TYPES) {
    const { enabled, count } = parsed.data[t];
    mix[t] = { enabled, count: enabled ? count : "general" };
  }
  const issues = validateQuestionMix(mix);
  if (issues.length > 0) return { ok: false, message: issues[0]!.message };
  return { ok: true, mix };
}

/** Read a mix stored on a generation job. Anything unusable reads as the default. */
export function readStoredMix(raw: unknown): QuestionMix | null {
  if (raw == null) return null;
  const parsed = parseQuestionMix(raw);
  if (!parsed.ok || isDefaultMix(parsed.mix)) return null;
  return parsed.mix;
}
