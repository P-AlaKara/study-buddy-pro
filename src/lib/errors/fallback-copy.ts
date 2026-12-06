// Wording and recovery action for a full-page or section error state, by kind
// of failure. Pure so it can be unit-tested; ErrorFallback renders it.
import type { AppError } from "./app-error";
import { userMessage } from "./classify";

export type FallbackIcon = "lock" | "offline" | "updated" | "missing" | "forbidden" | "alert";
export type FallbackAction = "sign_in" | "retry" | "reload" | "none";

export interface FallbackCopy {
  icon: FallbackIcon;
  title: string;
  body: string;
  action: FallbackAction;
  showReference: boolean;
}

export interface FallbackCopyOptions {
  /** "page" or "section": used in the default heading. */
  where: string;
  title?: string;
  description?: string;
  /** Whether the caller can retry in place (otherwise "Reload page"). */
  canRetry: boolean;
}

export function fallbackCopy(appError: AppError, options: FallbackCopyOptions): FallbackCopy {
  const retry: FallbackAction = options.canRetry ? "retry" : "reload";
  switch (appError.code) {
    case "unauthenticated":
      return {
        icon: "lock",
        title: "Your session has expired",
        body: "Sign in again to pick up where you left off.",
        action: "sign_in",
        showReference: false,
      };
    case "network":
      return {
        icon: "offline",
        title: "You seem to be offline",
        body: appError.message,
        action: retry,
        showReference: false,
      };
    case "app_updated":
      return {
        icon: "updated",
        title: "Jua has been updated",
        body: "Reload the page to get the latest version.",
        action: "reload",
        showReference: false,
      };
    case "not_found":
      return {
        icon: "missing",
        title: options.title ?? "We couldn't find that",
        body: options.description ?? "It may have been moved or deleted.",
        action: "none",
        showReference: false,
      };
    case "forbidden":
      return {
        icon: "forbidden",
        title: options.title ?? "You don't have access to this",
        body: options.description ?? appError.message,
        action: "none",
        showReference: false,
      };
    default:
      return {
        icon: "alert",
        title: options.title ?? `This ${options.where} didn't load`,
        body: userMessage(appError, options.description),
        action: retry,
        showReference: true,
      };
  }
}
