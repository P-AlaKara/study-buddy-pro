// Error text that is safe to show students. Built on the app-wide rule
// (only AppError messages, which were written for users, are ever shown; see
// src/lib/errors/), plus an OSCE-specific filter: messages that describe the
// technology behind the station ("The AI took too long…") become the station's
// own retry wording. The original error is still logged by the caller.
import { userMessage } from "@/lib/errors/classify";

const TECHNICAL = /\bAI\b|OpenAI|Gemini|\bLLM\b/;

export function studentErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message = userMessage(error, fallback).trim();
  if (!message || TECHNICAL.test(message)) return fallback;
  return message;
}
