// Global server-function error boundary (registered in src/start.ts).
//
// Server side: every failure inside any server function (validation, auth,
// database, AI provider, plain bugs) is classified, logged once with a
// correlation id and sanitised context, and replaced by a wire-safe AppError:
// message + code + status + correlation id. Stacks and causes stay on the
// server.
//
// Client side: whatever comes back (or fails to come back) is normalised to an
// AppError, so callers can always rely on `error.message` being displayable.
// A 401 also announces "session expired" once, however the caller handles it.
//
// Redirects, notFound() and raw Responses are control flow and pass through.
import { createMiddleware } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { isNotFound, isRedirect } from "@tanstack/react-router";

import { toWireError } from "./app-error";
import { classifyServerError, toAppError } from "./classify";
import { logError } from "./log";
import { announceSessionExpired } from "../notify";

function isControlFlow(error: unknown): boolean {
  return error instanceof Response || isRedirect(error) || isNotFound(error);
}

export const serverFnErrorMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    try {
      return await next();
    } catch (error) {
      if (isControlFlow(error)) throw error;
      const appError = toAppError(error);
      // Whoever catches this, the user must learn their session ended.
      if (appError.code === "unauthenticated") announceSessionExpired();
      throw appError;
    }
  })
  .server(async ({ next, serverFnMeta }) => {
    try {
      return await next();
    } catch (error) {
      if (isControlFlow(error)) throw error;
      const appError = classifyServerError(error);
      const correlationId = logError({
        scope: `serverFn ${serverFnMeta?.name ?? "unknown"}`,
        error,
        appError,
        context: { file: serverFnMeta?.filename },
      });
      try {
        setResponseStatus(appError.status);
      } catch {
        // No HTTP response to annotate (direct SSR call): nothing to do.
      }
      throw toWireError(appError, correlationId);
    }
  });
