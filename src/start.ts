import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { logError } from "./lib/errors/log";
import { serverFnErrorMiddleware } from "./lib/errors/middleware";
import { appErrorSerializationAdapter } from "./lib/errors/serialization";
import { createSafeServerFetch } from "./lib/errors/server-fetch";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    const correlationId = logError({
      scope: "Request",
      error,
      context: { method: request.method, path: new URL(request.url).pathname },
    });
    return new Response(renderErrorPage(correlationId), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// App-owned auth travels in an httpOnly session cookie that the browser sends
// automatically with same-origin server-function requests, so no client
// function middleware is needed to attach a bearer token. The CSRF middleware
// protects those cookie-authenticated requests from cross-site use.
//
// Error handling (see src/lib/errors/): every server function runs inside
// serverFnErrorMiddleware, which logs failures with a correlation id and sends
// the browser only a safe AppError; the browser-side fetch turns transport
// failures (offline, host 413/504 pages) into AppErrors too. The serialization
// adapter carries the AppError's code and reference id across the wire (the
// framework's default error serializer keeps only the message).
export const startInstance = createStart(() => ({
  serializationAdapters: [appErrorSerializationAdapter],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
  functionMiddleware: [serverFnErrorMiddleware],
  serverFns: { fetch: createSafeServerFetch() },
}));
