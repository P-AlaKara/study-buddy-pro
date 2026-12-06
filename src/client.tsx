// Browser entry. Same as TanStack Start's default entry (StrictMode +
// hydrateRoot), with one addition: a handler for React's recoverable errors.
//
// React reports an error as recoverable when it has already fixed things
// itself, e.g. a hydration mismatch or a component that failed during the
// server render and rendered fine in the browser. By default React passes
// these to window.reportError, and the global error handler
// (src/lib/global-error-handlers.ts) would then show a "Something went wrong"
// toast for a page that works. They are logged here instead, with no toast.
// Real render failures still reach the error boundaries and their fallbacks.
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";

import { logError } from "./lib/errors/log";

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
    {
      onRecoverableError(error, info) {
        logError({
          scope: "React recovered",
          error,
          level: "warn",
          context: { componentStack: info.componentStack?.split("\n").slice(0, 8).join("\n") },
        });
      },
    },
  );
});
