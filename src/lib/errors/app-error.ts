// The one error type the UI is allowed to show.
//
// Contract: an AppError's `message` is ALWAYS safe to display: short, plain
// language, no stack traces, SQL, file paths, provider payloads or personal
// data. Technical detail belongs on `cause` (server-side only; it is stripped
// before an error crosses the network) and in the logs.
//
// This module is isomorphic and dependency-free (relative imports only) so the
// server, the browser and the tsc-compiled test scripts can all load it.

export type ErrorCode =
  | "network"
  | "timeout"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "validation"
  | "conflict"
  | "payload_too_large"
  | "rate_limited"
  | "upload_failed"
  | "ai_unavailable"
  | "unavailable"
  | "app_updated"
  | "aborted"
  | "unknown";

export const DEFAULT_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  network: "Couldn't connect. Check your connection and try again.",
  timeout: "This is taking longer than expected. Please try again.",
  unauthenticated: "Your session has expired. Sign in to continue.",
  forbidden: "You don't have access to that.",
  not_found: "We couldn't find what you were looking for.",
  validation: "Some details aren't quite right. Check them and try again.",
  conflict: "This changed while you were working. Refresh and try again.",
  payload_too_large: "That file is too large to upload. Try a smaller file.",
  rate_limited: "You're going a little fast. Wait a moment and try again.",
  upload_failed: "The file couldn't be uploaded. Please try again.",
  ai_unavailable: "The AI service isn't available right now. Please try again.",
  unavailable: "Jua is temporarily unavailable. Please try again shortly.",
  app_updated: "Jua has been updated. Reload the page to continue.",
  aborted: "The request was cancelled.",
  unknown: "Something went wrong. Please try again.",
};

const DEFAULT_STATUS: Readonly<Record<ErrorCode, number>> = {
  network: 503,
  timeout: 504,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  validation: 400,
  conflict: 409,
  payload_too_large: 413,
  rate_limited: 429,
  upload_failed: 500,
  ai_unavailable: 503,
  unavailable: 503,
  app_updated: 409,
  aborted: 499,
  unknown: 500,
};

/** Codes worth retrying automatically or offering a "Try again" for. */
const RETRYABLE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "network",
  "timeout",
  "rate_limited",
  "upload_failed",
  "ai_unavailable",
  "unavailable",
  "unknown",
]);

export const APP_ERROR_NAME = "AppError";

export interface AppErrorOptions {
  status?: number;
  retryable?: boolean;
  correlationId?: string;
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  correlationId: string | undefined;

  constructor(message?: string, code: ErrorCode = "unknown", options: AppErrorOptions = {}) {
    // Only pass `cause` when there is one: `{ cause: undefined }` would still
    // create an own `cause` property, which would then be serialised.
    super(
      message?.trim() || DEFAULT_MESSAGES[code],
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = APP_ERROR_NAME;
    this.code = code;
    this.status = options.status ?? DEFAULT_STATUS[code];
    this.retryable = options.retryable ?? RETRYABLE.has(code);
    this.correlationId = options.correlationId;
  }

  /** True when the message is just the stock text for its code. */
  get isGeneric(): boolean {
    return this.message === DEFAULT_MESSAGES[this.code];
  }
}

const ERROR_CODES = new Set(Object.keys(DEFAULT_MESSAGES));

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && ERROR_CODES.has(value);
}

/**
 * An AppError that crossed the network arrives as a plain Error with
 * name "AppError" and its fields as own properties (seroval keeps them).
 */
export function isWireAppError(value: unknown): value is Error & {
  code: ErrorCode;
  status?: number;
  retryable?: boolean;
  correlationId?: string;
} {
  if (value instanceof AppError) return true;
  if (!(value instanceof Error) || value.name !== APP_ERROR_NAME) return false;
  return isErrorCode((value as { code?: unknown }).code);
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

/** Rebuild a real AppError from its wire shape. */
export function reviveAppError(value: Error & { code: ErrorCode }): AppError {
  if (value instanceof AppError) return value;
  const { status, retryable, correlationId } = value as {
    status?: unknown;
    retryable?: unknown;
    correlationId?: unknown;
  };
  const options: AppErrorOptions = {};
  if (typeof status === "number") options.status = status;
  if (typeof retryable === "boolean") options.retryable = retryable;
  if (typeof correlationId === "string") options.correlationId = correlationId;
  return new AppError(value.message, value.code, options);
}

/**
 * The exact object that is allowed to leave the server: message, code, status,
 * retryable and correlation id. No stack, no cause, nothing else.
 */
export function toWireError(error: AppError, correlationId?: string): AppError {
  const options: AppErrorOptions = { status: error.status, retryable: error.retryable };
  const id = correlationId ?? error.correlationId;
  if (id) options.correlationId = id;
  const wire = new AppError(error.message, error.code, options);
  // seroval serializes own `stack` properties; drop it so server file paths
  // never reach the browser.
  try {
    delete (wire as { stack?: string }).stack;
  } catch {
    (wire as { stack?: string }).stack = "";
  }
  if (!id) delete (wire as { correlationId?: string }).correlationId;
  delete (wire as { cause?: unknown }).cause;
  return wire;
}

/** Short, human-quotable id shared by a log line and the message a user sees. */
export function newCorrelationId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  const cryptoApi = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length];
  return id;
}

/**
 * Wrap a database/storage failure. The original error (with its SQL code,
 * details and hint) is kept as `cause` for the logs; users see `message`, or
 * the screen's own wording when omitted.
 */
export function dbError(cause: unknown, message?: string): AppError {
  const code = (cause as { code?: unknown } | null)?.code;
  if (code === "57014") return new AppError(message, "timeout", { cause });
  return new AppError(message, "unknown", { cause });
}

export function defaultStatusFor(code: ErrorCode): number {
  return DEFAULT_STATUS[code];
}

export function codeForStatus(status: number): ErrorCode {
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 408 || status === 504) return "timeout";
  if (status === 409) return "conflict";
  if (status === 413) return "payload_too_large";
  if (status === 429) return "rate_limited";
  if (status === 502 || status === 503) return "unavailable";
  return "unknown";
}
