// The app's single notification API. Components call `notify.*` for plain
// messages and `handleError()` for failures; nothing should call sonner's
// `toast` directly, so wording, de-duplication, placement and recovery actions
// stay consistent.
//
//   notify.success("Card saved.");
//   catch (error) {
//     handleError(error, { scope: "Flashcards: save card",
//                          fallback: "We couldn't save the card.",
//                          retry: () => save() });
//   }
import { toast, type ExternalToast } from "sonner";

import { AppError } from "./errors/app-error";
import { toAppError, userMessage } from "./errors/classify";
import { createDeduper } from "./errors/dedupe";
import { logError } from "./errors/log";

export interface NotifyAction {
  label: string;
  onClick: () => void;
}

export interface NotifyOptions {
  description?: string;
  action?: NotifyAction;
  /** Same id → the visible toast is updated instead of stacking a new one. */
  id?: string;
  /** Milliseconds; Infinity keeps it until dismissed. */
  duration?: number;
}

type Variant = "success" | "info" | "warning" | "error";

const DURATION: Record<Variant, number> = {
  success: 4000,
  info: 5000,
  warning: 7000,
  error: 8000,
};

// Identical messages inside this window are shown once.
const deduper = createDeduper(4000);

const canToast = (): boolean => typeof window !== "undefined";

function show(variant: Variant, message: string, options: NotifyOptions = {}): void {
  if (!canToast()) return;
  const id = options.id ?? `${variant}:${message}`;
  // An explicit id updates in place (progress-style toasts); otherwise drop
  // repeats so a burst of identical failures produces one toast.
  if (!options.id && !deduper.shouldShow(id)) return;
  const toastOptions: ExternalToast = {
    id,
    duration: options.duration ?? DURATION[variant],
  };
  if (options.description) toastOptions.description = options.description;
  if (options.action) toastOptions.action = options.action;
  toast[variant](message, toastOptions);
}

export const notify = {
  success: (message: string, options?: NotifyOptions) => show("success", message, options),
  info: (message: string, options?: NotifyOptions) => show("info", message, options),
  warning: (message: string, options?: NotifyOptions) => show("warning", message, options),
  error: (message: string, options?: NotifyOptions) => show("error", message, options),
  dismiss: (id?: string) => {
    if (canToast()) toast.dismiss(id);
  },
};

// ---------------------------------------------------------------------------
// Session expiry
// ---------------------------------------------------------------------------

type Listener = () => void;
const sessionExpiredListeners = new Set<Listener>();

/** Subscribe to "the server said this session is no longer valid". */
export function onSessionExpired(listener: Listener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

let lastAnnounced = 0;

/**
 * The server rejected the session: tell subscribers (the root drops its
 * cached identity) and show one "Sign in" toast. Called for every 401 by the
 * server-function middleware, so it is throttled.
 */
export function announceSessionExpired(): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - lastAnnounced < 2000) return;
  lastAnnounced = now;
  for (const listener of sessionExpiredListeners) {
    try {
      listener();
    } catch {
      // a listener failing must not mask the original error
    }
  }
  showErrorToast(new AppError(undefined, "unauthenticated"));
}

/** Send the user to sign in, coming back to the current page afterwards. */
export function goToSignIn(): void {
  if (typeof window === "undefined") return;
  const here = `${window.location.pathname}${window.location.search}`;
  const target =
    here && here !== "/" && !here.startsWith("/login")
      ? `/login?redirect=${encodeURIComponent(here)}`
      : "/login";
  window.location.assign(target);
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Codes whose toast shows a support reference (the user can quote it). */
const SHOW_REFERENCE = new Set(["unknown", "unavailable", "ai_unavailable", "upload_failed"]);

export interface ShowErrorOptions {
  /** The screen's own wording, used instead of generic text. */
  fallback?: string;
  /** Offer "Try again" when the failure is retryable. */
  retry?: () => void;
}

/** Show the right toast for an already-classified error. */
export function showErrorToast(appError: AppError, options: ShowErrorOptions = {}): void {
  if (appError.code === "aborted") return;
  const message = userMessage(appError, options.fallback);

  if (appError.code === "unauthenticated") {
    show("error", message, {
      id: "session-expired",
      duration: 12000,
      action: { label: "Sign in", onClick: goToSignIn },
    });
    return;
  }
  if (appError.code === "app_updated") {
    show("warning", message, {
      id: "app-updated",
      duration: Infinity,
      action: { label: "Reload", onClick: () => window.location.reload() },
    });
    return;
  }

  const toastOptions: NotifyOptions = {};
  if (appError.correlationId && SHOW_REFERENCE.has(appError.code)) {
    toastOptions.description = `Reference: ${appError.correlationId}`;
  }
  if (options.retry && appError.retryable) {
    const retry = options.retry;
    toastOptions.action = { label: "Try again", onClick: () => retry() };
  }
  const variant: Variant = appError.code === "rate_limited" ? "warning" : "error";
  show(variant, message, toastOptions);
}

export interface HandleErrorOptions extends ShowErrorOptions {
  /** Where it happened, for the logs: "Exam generator: upload". */
  scope: string;
  /** Extra diagnostic fields; sanitised before logging. */
  context?: Record<string, unknown>;
  /** Set false when the screen shows its own inline error state. */
  toast?: boolean;
}

/**
 * For background work that already degrades gracefully (autosave/sync with a
 * local copy, polling): log the failure, and only interrupt the user when they
 * must act: signed out, or the app was updated underneath them.
 */
// A poll that fails every few seconds while offline is logged once a minute.
const backgroundLogDeduper = createDeduper(60_000);

export function reportBackgroundError(
  error: unknown,
  scope: string,
  context?: Record<string, unknown>,
): AppError {
  const appError = toAppError(error);
  if (appError.code === "aborted") return appError;
  if (backgroundLogDeduper.shouldShow(`${scope}:${appError.code}`)) {
    const logOptions: Parameters<typeof logError>[0] = { scope, error, appError };
    if (context) logOptions.context = context;
    appError.correlationId ??= logError(logOptions);
  }
  if (appError.code === "unauthenticated") announceSessionExpired();
  else if (appError.code === "app_updated") showErrorToast(appError);
  return appError;
}

/**
 * Classify, log (sanitised, with a correlation id) and, unless told otherwise,
 * toast an error. Returns the AppError so callers can render an inline state
 * with `appError.message` (always safe to display).
 */
export function handleError(error: unknown, options: HandleErrorOptions): AppError {
  const appError = toAppError(
    error,
    options.fallback === undefined ? {} : { fallback: options.fallback },
  );
  if (appError.code === "aborted") return appError;

  const logOptions: Parameters<typeof logError>[0] = {
    scope: options.scope,
    error,
    appError,
  };
  if (options.context) logOptions.context = options.context;
  const correlationId = logError(logOptions);
  appError.correlationId ??= correlationId;

  if (appError.code === "unauthenticated") {
    announceSessionExpired();
    return appError;
  }
  if (options.toast !== false) {
    const showOptions: ShowErrorOptions = {};
    if (options.fallback !== undefined) showOptions.fallback = options.fallback;
    if (options.retry) showOptions.retry = options.retry;
    showErrorToast(appError, showOptions);
  }
  return appError;
}
