// Shared retry policy (used by React Query and by manual retry helpers).

import { toAppError } from "./classify";

/** Retry transient failures a couple of times; never retry user/auth errors. */
export function shouldRetry(failureCount: number, error: unknown, maxRetries = 2): boolean {
  const appError = toAppError(error);
  if (!appError.retryable) return false;
  // An unclassified server error is retried once at most: it is more likely a
  // bug than a blip.
  const limit = appError.code === "unknown" ? Math.min(1, maxRetries) : maxRetries;
  return failureCount < limit;
}

/** Exponential backoff with a ceiling, in milliseconds. */
export function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 8000);
}
