// Logs the real underlying error for developers (browser dev tools, server
// logs) while the UI keeps showing a friendly message. Never surface the raw
// error to the user: render `userMessage(error, "…")` or call `handleError`.
//
// Kept as a thin wrapper over the structured logger in ./errors/log so the
// existing call sites get correlation ids and sanitised context for free.
// Returns the correlation id the failure was logged under.
//
// `scope` is a short, greppable label for where the failure happened, e.g.
// "OSCE guided action".
import { isAppError } from "./errors/app-error";
import { toAppError } from "./errors/classify";
import { logError } from "./errors/log";

export function logProblem(
  scope: string,
  error: unknown,
  context?: Record<string, unknown>,
): string {
  // Classify so the entry carries the failure kind and the right level (a
  // rejected password is a warning, not an error), and reuses the server's
  // correlation id when the failure came from a server function.
  const appError = toAppError(error);
  const options: Parameters<typeof logError>[0] = { scope, error, appError };
  if (context) options.context = context;
  const correlationId = logError(options);
  if (isAppError(error) && !error.correlationId) error.correlationId = correlationId;
  return correlationId;
}
