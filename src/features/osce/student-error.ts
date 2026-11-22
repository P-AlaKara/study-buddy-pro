// Error text that is safe to show students. Server messages are mostly written
// for students already, but internal ones (model validation, provider
// failures) describe the technology behind the station; those become a plain
// retry message. The original error is still logged by the caller.
const TECHNICAL = /\bAI\b|OpenAI|Gemini|\bLLM\b/;

export function studentErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message = error instanceof Error ? error.message.trim() : "";
  if (!message || TECHNICAL.test(message)) return fallback;
  return message;
}
