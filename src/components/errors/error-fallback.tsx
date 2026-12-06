// What a user sees when a page or a section fails to render or load.
// Wording and recovery actions depend on the kind of failure (signed out,
// offline, app updated, missing, generic; see lib/errors/fallback-copy); the
// raw error never appears.
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  Home,
  LockKeyhole,
  RefreshCw,
  SearchX,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  WifiOff,
} from "lucide-react";

import { toAppError } from "@/lib/errors/classify";
import { fallbackCopy, type FallbackIcon } from "@/lib/errors/fallback-copy";
import { logError } from "@/lib/errors/log";
import { goToSignIn } from "@/lib/notify";

export type ErrorFallbackVariant = "page" | "route" | "section";

export interface ErrorFallbackProps {
  error: unknown;
  /** Re-render / refetch. Omit when retrying cannot help. */
  onRetry?: () => void;
  variant?: ErrorFallbackVariant;
  /** Log scope; when omitted the error is assumed to be logged already. */
  scope?: string;
  /** Overrides the default heading. */
  title?: string;
  /** Overrides the body text for generic failures. */
  description?: string;
  /** Correlation id when the caller already logged the error. */
  correlationId?: string;
  showHomeLink?: boolean;
}

const ICONS: Record<FallbackIcon, ReactNode> = {
  lock: <LockKeyhole className="size-6" aria-hidden="true" />,
  offline: <WifiOff className="size-6" aria-hidden="true" />,
  updated: <Sparkles className="size-6" aria-hidden="true" />,
  missing: <SearchX className="size-6" aria-hidden="true" />,
  forbidden: <ShieldAlert className="size-6" aria-hidden="true" />,
  alert: <TriangleAlert className="size-6" aria-hidden="true" />,
};

export function ErrorFallback(props: ErrorFallbackProps) {
  const { error, onRetry, variant = "route", scope, showHomeLink = variant !== "section" } = props;
  const appError = useMemo(() => toAppError(error), [error]);

  // Log once per distinct error (unless the caller already did) so the
  // reference shown below matches a log line.
  const reference = useMemo(() => {
    if (props.correlationId) return props.correlationId;
    if (!scope) return appError.correlationId;
    const id = logError({ scope, error, appError });
    appError.correlationId ??= id;
    return appError.correlationId;
  }, [appError, error, scope, props.correlationId]);

  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Move focus to the message so keyboard and screen-reader users land on it.
    if (variant !== "section") headingRef.current?.focus();
  }, [variant, error]);

  const copyOptions: Parameters<typeof fallbackCopy>[1] = {
    where: variant === "section" ? "section" : "page",
    canRetry: Boolean(onRetry),
  };
  if (props.title !== undefined) copyOptions.title = props.title;
  if (props.description !== undefined) copyOptions.description = props.description;
  const copy = fallbackCopy(appError, copyOptions);

  const primary =
    copy.action === "sign_in"
      ? { label: "Sign in", onClick: goToSignIn }
      : copy.action === "retry" && onRetry
        ? { label: "Try again", onClick: onRetry }
        : copy.action === "reload" || copy.action === "retry"
          ? { label: "Reload page", onClick: () => window.location.reload() }
          : null;

  const container =
    variant === "page"
      ? "flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12"
      : variant === "route"
        ? "flex min-h-[60vh] items-center justify-center px-4 py-12"
        : "rounded-[22px] border border-border bg-card px-5 py-6";

  return (
    <div className={container} role="alert">
      <div className={variant === "section" ? "text-center" : "max-w-md text-center"}>
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-pink-soft text-rose-700">
          {ICONS[copy.icon]}
        </div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-black tracking-tight text-foreground outline-none"
        >
          {copy.title}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm font-semibold text-muted-foreground">
          {copy.body}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {primary && (
            <button
              type="button"
              onClick={primary.onClick}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {primary.label}
            </button>
          )}
          {showHomeLink && (
            <a
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-extrabold text-foreground transition-colors hover:bg-muted"
            >
              <Home className="size-4" aria-hidden="true" />
              Go home
            </a>
          )}
        </div>
        {copy.showReference && reference && (
          <p className="mt-4 text-xs font-semibold text-muted-foreground">
            Reference: <span className="font-mono">{reference}</span>
          </p>
        )}
      </div>
    </div>
  );
}
