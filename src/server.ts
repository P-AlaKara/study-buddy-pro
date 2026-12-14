import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { logError } from "./lib/errors/log";
import {
  CSP_REPORT_PATH,
  createCspNonce,
  withSecurityHeaders,
} from "./server/http/security-headers";
import { handleCspReport } from "./server/http/csp-report";

type ServerEntry = {
  // `context` becomes the request context: src/router.tsx reads the nonce from it.
  fetch: (
    request: Request,
    opts?: { context?: { nonce?: string } },
  ) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const correlationId = logError({
    scope: "SSR",
    error: consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`),
  });
  return new Response(renderErrorPage(correlationId), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

async function respond(request: Request, nonce: string): Promise<Response> {
  if (new URL(request.url).pathname === CSP_REPORT_PATH) return handleCspReport(request);
  try {
    const handler = await getServerEntry();
    const response = await handler.fetch(request, { context: { nonce } });
    return await normalizeCatastrophicSsrResponse(response);
  } catch (error) {
    const correlationId = logError({ scope: "Server entry", error });
    return new Response(renderErrorPage(correlationId), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}

export default {
  async fetch(request: Request) {
    // One nonce per response: TanStack puts it on its inline scripts and the
    // Content-Security-Policy header allows exactly those.
    const nonce = createCspNonce();
    const response = await respond(request, nonce);
    return withSecurityHeaders(response, { nonce, requestUrl: request.url });
  },
};
