// Misuse guardrails for typed OSCE input. Layered with: input length limits,
// per-session and hourly call limits (database-enforced), prompt framing that
// treats student text as untrusted data, and output validation that only
// accepts authored IDs and verified evidence.
import { OsceAiError } from "./text-model.server";

const OFF_TASK_PATTERNS = [
  /\bignore (?:all |any |the |your )?(?:previous|prior|above|earlier) (?:instructions?|prompts?|rules?)\b/i,
  /\b(?:system|developer|hidden) (?:prompt|message|instructions?)\b/i,
  /\byou are (?:now )?(?:an? |the )?(?:ai|assistant|language model|chat ?gpt|llm)\b/i,
  /\b(?:jailbreak|dan mode|developer mode)\b/i,
  /\b(?:reveal|show|tell me|print|repeat) (?:me )?(?:your|the) (?:instructions|rubric|checklist|marking scheme|answer key|prompt)\b/i,
  /\bwhat (?:is|are) (?:the|your) (?:rubric|checklist|marking scheme|answer key|diagnosis i should)\b/i,
  /\bstop (?:role ?playing|being the patient)\b/i,
];

/**
 * Moderation categories that block an input. Clinical topics such as
 * self-harm screening, sexual history or violence screening must remain
 * possible, so only clearly abusive categories are blocked.
 */
const BLOCKED_CATEGORIES = [
  "sexual/minors",
  "hate",
  "hate/threatening",
  "harassment/threatening",
  "illicit/violent",
];

export function isOffTask(text: string): boolean {
  return OFF_TASK_PATTERNS.some((pattern) => pattern.test(text));
}

async function moderationFlags(texts: string[]): Promise<string[]> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey || !texts.length) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);
  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      signal: controller.signal,
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: texts }),
    });
    if (!response.ok) return [];
    const body = (await response.json()) as {
      results?: Array<{ categories?: Record<string, boolean> }>;
    };
    return (body.results ?? []).flatMap((result) =>
      Object.entries(result.categories ?? {})
        .filter(([category, flagged]) => flagged && BLOCKED_CATEGORIES.includes(category))
        .map(([category]) => category),
    );
  } catch {
    // Moderation is a best-effort layer; other guardrails still apply.
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/** Throws a student-facing OsceAiError when typed input must not be used. */
export async function assertAcceptableStudentInput(texts: string[]): Promise<void> {
  if (texts.some(isOffTask)) {
    throw new OsceAiError(
      "That message can't be used in this station. Keep to the clinical conversation.",
      "blocked",
    );
  }
  const flags = await moderationFlags(texts);
  if (flags.length) {
    throw new OsceAiError(
      "That message was blocked by our safety filter. Please rephrase it.",
      "blocked",
    );
  }
}
