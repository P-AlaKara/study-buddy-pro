// React Query defaults: shared retry policy and central error reporting.
//
// Queries: a first-load failure is left to the component's own error state
// (no toast, so the screen doesn't show the same problem twice). A failed
// background refresh, while stale data is still on screen, toasts once.
// Session expiry and connectivity always toast.
//
// Mutations: if the call site passes its own onError it owns the feedback;
// otherwise the failure is reported here with `meta.errorMessage` wording.
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { toAppError } from "./errors/classify";
import { retryDelay, shouldRetry } from "./errors/retry";
import { handleError } from "./notify";

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: { errorMessage?: string; silent?: boolean };
    mutationMeta: { errorMessage?: string; silent?: boolean };
  }
}

function scopeFor(kind: string, key: readonly unknown[]): string {
  const name = key
    .filter((part) => typeof part === "string")
    .slice(0, 2)
    .join("/");
  return `${kind} ${name || "anonymous"}`;
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError(error, query) {
        const appError = toAppError(error);
        const alwaysToast = appError.code === "unauthenticated" || appError.code === "network";
        const backgroundFailure = query.state.data !== undefined;
        const options: Parameters<typeof handleError>[1] = {
          scope: scopeFor("query", query.queryKey),
          toast: !query.meta?.silent && (alwaysToast || backgroundFailure),
        };
        if (query.meta?.errorMessage) options.fallback = query.meta.errorMessage;
        handleError(error, options);
      },
    }),
    mutationCache: new MutationCache({
      onError(error, _variables, _context, mutation) {
        if (mutation.options.onError) return;
        const options: Parameters<typeof handleError>[1] = {
          scope: scopeFor("mutation", mutation.options.mutationKey ?? []),
          toast: !mutation.meta?.silent,
        };
        if (mutation.meta?.errorMessage) options.fallback = mutation.meta.errorMessage;
        handleError(error, options);
      },
    }),
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => shouldRetry(failureCount, error),
        retryDelay,
      },
      mutations: { retry: false },
    },
  });
}
