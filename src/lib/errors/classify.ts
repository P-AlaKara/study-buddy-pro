// Turns anything that was thrown into an AppError whose message is safe to show.
//
// `toAppError` is used everywhere (browser and server). `classifyServerError`
// adds the server-only knowledge (auth, database, AI provider, validation
// failures) and is what the global server-function middleware calls before an
// error is sent to the browser. Neither ever copies a raw message from an
// unrecognised error: that text stays in the logs.

import {
  AppError,
  DEFAULT_MESSAGES,
  codeForStatus,
  isWireAppError,
  reviveAppError,
  type ErrorCode,
} from "./app-error";

type Named = { name?: unknown; message?: unknown; code?: unknown; status?: unknown };

function asNamed(error: unknown): Named {
  return error !== null && typeof error === "object" ? (error as Named) : {};
}

function messageOf(error: unknown): string {
  const { message } = asNamed(error);
  return typeof message === "string" ? message : "";
}

export function isAbortError(error: unknown): boolean {
  const { name } = asNamed(error);
  return name === "AbortError" || (name === "TimeoutError" && error instanceof Error);
}

/** fetch() rejections across browsers, plus Node's undici. */
export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof TypeError)) return false;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|network connection was lost|err_internet_disconnected/i.test(
    error.message,
  );
}

/** A lazy route/module chunk that no longer exists (usually after a deploy). */
export function isChunkLoadError(error: unknown): boolean {
  const { name } = asNamed(error);
  const message = messageOf(error);
  return (
    name === "ChunkLoadError" ||
    /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css/i.test(
      message,
    )
  );
}

export function isZodError(error: unknown): error is Error & {
  issues: Array<{ message?: unknown }>;
} {
  const { name } = asNamed(error);
  return name === "ZodError" && Array.isArray((error as { issues?: unknown }).issues);
}

/**
 * TanStack Start reports Standard Schema failures as
 * `new Error(JSON.stringify(issues, undefined, 2))`.
 */
function standardSchemaIssues(error: unknown): Array<{ message?: unknown }> | null {
  const message = messageOf(error).trim();
  if (!message.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(message);
    if (
      Array.isArray(parsed) &&
      parsed.every((i) => i && typeof i === "object" && "message" in i)
    ) {
      return parsed as Array<{ message?: unknown }>;
    }
  } catch {
    // not JSON: not a schema failure
  }
  return null;
}

/**
 * Validation messages written in this codebase are full sentences
 * ("Enter a valid email address."). Library defaults are fragments
 * ("Required", "Expected string, received number") and can name internal
 * fields, so they are replaced by the generic validation message.
 */
export function safeValidationMessage(issues: Array<{ message?: unknown }>): string {
  const first = issues.find((issue) => typeof issue.message === "string")?.message;
  if (
    typeof first === "string" &&
    first.length <= 160 &&
    /^[A-Z].*[.!?]$/.test(first.trim()) &&
    !/[{}<>`$\\]|\bat \w+ \(|\/[a-z_-]+\//i.test(first)
  ) {
    return first.trim();
  }
  return DEFAULT_MESSAGES.validation;
}

export interface ToAppErrorOptions {
  /** Message to use when the error carries nothing safe or specific. */
  fallback?: string;
  /** Code to use for unrecognised errors (default "unknown"). */
  code?: ErrorCode;
}

/**
 * Normalise any thrown value. Recognised shapes keep their specific code and
 * message; everything else becomes `options.code` with a stock message: the
 * raw message is never copied.
 */
export function toAppError(error: unknown, options: ToAppErrorOptions = {}): AppError {
  if (error instanceof AppError) return error;
  if (isWireAppError(error)) return reviveAppError(error);
  if (isAbortError(error)) return new AppError(undefined, "aborted", { cause: error });
  if (isChunkLoadError(error)) return new AppError(undefined, "app_updated", { cause: error });
  if (isNetworkError(error) || isBrowserOffline()) {
    return new AppError(undefined, "network", { cause: error });
  }
  if (isZodError(error)) {
    return new AppError(safeValidationMessage(error.issues), "validation", { cause: error });
  }
  const code = options.code ?? "unknown";
  return new AppError(options.fallback ?? DEFAULT_MESSAGES[code], code, { cause: error });
}

function isBrowserOffline(): boolean {
  const nav = (globalThis as { navigator?: { onLine?: boolean } }).navigator;
  // navigator.onLine is only trustworthy when it says "offline".
  return typeof nav?.onLine === "boolean" && nav.onLine === false && "document" in globalThis;
}

/** Codes whose stock message is more useful than a screen's own fallback. */
const ACTIONABLE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "network",
  "timeout",
  "unauthenticated",
  "forbidden",
  "rate_limited",
  "payload_too_large",
  "app_updated",
]);

/**
 * The sentence to show for an error. `fallback` is the screen's own wording
 * ("We couldn't save the card.") and wins over generic text.
 */
export function userMessage(error: unknown, fallback?: string): string {
  const appError = toAppError(error, fallback === undefined ? {} : { fallback });
  if (fallback && appError.isGeneric && !ACTIONABLE.has(appError.code)) return fallback;
  return appError.message;
}

// ---------------------------------------------------------------------------
// Server-side classification
// ---------------------------------------------------------------------------

const AI_ERROR_NAMES = new Set(["OpenAIGenerationError", "GeminiGenerationError", "OsceAiError"]);

function aiMessage(code: unknown): string {
  switch (code) {
    case "unconfigured":
      return "This AI feature isn't available right now. Please try again later.";
    case "timeout":
      return "The AI took too long to respond. Please try again.";
    case "invalid_output":
      return "The AI returned an unexpected response. Please try again.";
    case "limit":
      return "You've reached the AI practice limit for now. Please try again later.";
    case "blocked":
      return "The AI couldn't respond to that. Try rephrasing and send it again.";
    default:
      return DEFAULT_MESSAGES.ai_unavailable;
  }
}

/** PostgREST / Postgres errors from supabase-js: `{ code, message, details, hint }`. */
function isDatabaseError(error: unknown): boolean {
  if (error === null || typeof error !== "object") return false;
  const { code } = error as { code?: unknown };
  const hasPgShape = "details" in error || "hint" in error;
  return (
    typeof code === "string" &&
    (/^[0-9A-Z]{5}$/.test(code) || /^PGRST\d+$/.test(code)) &&
    hasPgShape
  );
}

function statusOf(error: unknown): number | undefined {
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown };
  const value = typeof status === "number" ? status : statusCode;
  return typeof value === "number" && value >= 400 && value <= 599 ? value : undefined;
}

/**
 * Classify a server-side failure. Only messages that were written for users
 * (AppError, validation sentences, our typed AI errors) are kept.
 */
export function classifyServerError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (isWireAppError(error)) return reviveAppError(error);

  const { name, code } = asNamed(error);

  if (name === "UnauthorizedError") {
    return new AppError(undefined, "unauthenticated", { cause: error });
  }
  if (name === "EmailAlreadyRegisteredError") {
    return new AppError("That email is already registered. Try signing in instead.", "conflict", {
      cause: error,
    });
  }
  if (isZodError(error)) {
    return new AppError(safeValidationMessage(error.issues), "validation", { cause: error });
  }
  const schemaIssues = standardSchemaIssues(error);
  if (schemaIssues) {
    return new AppError(safeValidationMessage(schemaIssues), "validation", { cause: error });
  }
  if (typeof name === "string" && AI_ERROR_NAMES.has(name)) {
    // OpenAI errors are created with a purpose-written message ("Your progress
    // is saved — try again"); the others are mapped from their code.
    const message =
      name === "OpenAIGenerationError" && code !== "unconfigured"
        ? messageOf(error)
        : aiMessage(code);
    return new AppError(message, "ai_unavailable", {
      cause: error,
      retryable: code !== "unconfigured" && code !== "limit",
    });
  }
  if (name === "ExtractionError") {
    return new AppError(messageOf(error), "validation", { cause: error });
  }
  if (isAbortError(error)) {
    return new AppError(undefined, "timeout", { cause: error });
  }
  if (isNetworkError(error)) {
    // The server could not reach a dependency (database, storage, AI).
    return new AppError(undefined, "unavailable", { cause: error });
  }
  if (isDatabaseError(error)) {
    if (code === "57014") return new AppError(undefined, "timeout", { cause: error });
    return new AppError(undefined, "unknown", { cause: error });
  }
  const status = statusOf(error);
  if (status !== undefined) {
    return new AppError(undefined, codeForStatus(status), { cause: error, status });
  }
  return new AppError(undefined, "unknown", { cause: error });
}
