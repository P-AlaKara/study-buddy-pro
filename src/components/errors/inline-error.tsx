// Inline error state for a section that failed to load or save: the message
// (always a safe, user-facing sentence) plus an optional "Try again".
import { RefreshCw, TriangleAlert } from "lucide-react";

export function InlineError({
  message,
  onRetry,
  retryLabel = "Try again",
  className = "",
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`clay-card flex flex-col items-start gap-3 bg-card p-5 sm:flex-row sm:items-center ${className}`}
    >
      <TriangleAlert className="size-5 shrink-0 text-rose-600" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-bold text-foreground">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-extrabold text-foreground transition-colors hover:bg-muted"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
