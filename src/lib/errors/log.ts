// Structured, sanitised error logging shared by the server and the browser.
//
// Server: one JSON line per failure (searchable in Vercel logs by
// correlationId, code or scope) with the full, scrubbed cause chain and stack.
// Browser: a compact console entry; the raw error object is only attached in
// development so production consoles do not echo provider or database detail.

import { newCorrelationId, type AppError } from "./app-error";
import { redactText, sanitizeForLog, summarizeError } from "./redact";

export type LogLevel = "error" | "warn";

export interface LogErrorOptions {
  /** Where it happened: "Exam generator: start", "osce.submitAttempt". */
  scope: string;
  error: unknown;
  /** The classified error, when the caller already has one. */
  appError?: AppError;
  correlationId?: string;
  context?: Record<string, unknown>;
  level?: LogLevel;
}

interface LoggerConfig {
  /** Attach raw error objects to browser console output (dev only). */
  verbose: boolean;
  sink: ((entry: Record<string, unknown>, level: LogLevel, raw: unknown) => void) | null;
}

const config: LoggerConfig = { verbose: false, sink: null };

export function configureErrorLogging(options: Partial<LoggerConfig>): void {
  Object.assign(config, options);
}

const isBrowser = (): boolean =>
  typeof (globalThis as { document?: unknown }).document !== "undefined";

/** Expected failures (bad input, signed out, missing record) log as warnings. */
export function levelFor(appError: AppError | undefined): LogLevel {
  if (!appError) return "error";
  switch (appError.code) {
    case "validation":
    case "unauthenticated":
    case "forbidden":
    case "not_found":
    case "conflict":
    case "rate_limited":
    case "aborted":
    case "payload_too_large":
      return "warn";
    default:
      return "error";
  }
}

/** Log a failure and return the correlation id it was logged under. */
export function logError(options: LogErrorOptions): string {
  const correlationId =
    options.correlationId ?? options.appError?.correlationId ?? newCorrelationId();
  const level = options.level ?? levelFor(options.appError);
  const entry: Record<string, unknown> = {
    level,
    scope: redactText(options.scope, 120),
    correlationId,
    at: new Date().toISOString(),
  };
  if (options.appError) {
    entry["code"] = options.appError.code;
    entry["status"] = options.appError.status;
  }
  // Warnings are expected outcomes: the stack adds noise, not insight.
  entry["error"] = summarizeError(options.error, level === "error");
  if (options.context && Object.keys(options.context).length > 0) {
    entry["context"] = sanitizeForLog(options.context);
  }

  try {
    if (config.sink) {
      config.sink(entry, level, options.error);
    } else if (isBrowser()) {
      const label = `[Jua] ${entry["scope"]} (${entry["code"] ?? "error"}, ref ${correlationId})`;
      const write = level === "warn" ? console.warn : console.error;
      if (config.verbose) write(label, options.error, entry);
      else write(label, entry);
    } else {
      const write = level === "warn" ? console.warn : console.error;
      write(JSON.stringify(entry));
    }
  } catch {
    // Logging must never become the failure.
  }
  return correlationId;
}
