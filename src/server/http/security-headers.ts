// HTTP security headers for every response the server produces: pages, server
// functions, the CSP report endpoint and the error page. Files in /assets and
// public/ are served by Vercel's CDN directly and never pass through here.
// Vercel adds Strict-Transport-Security itself.
//
// The Content-Security-Policy comes in two parts:
// - Enforced on every response: only directives that can't break the app (no
//   framing by other sites, no plugins, no <base> hijacking).
// - Report-Only on HTML pages: the full policy, with a per-request nonce that
//   TanStack stamps on its inline scripts (src/router.tsx). Browsers report what
//   it would have blocked to CSP_REPORT_PATH but block nothing. Once the reports
//   are clean, send it as Content-Security-Policy instead.

export const CSP_REPORT_PATH = "/api/csp-report";
const REPORT_GROUP = "csp";

/** 128 random bits, base64: a fresh one for every response. */
export function createCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

const ENFORCED_CSP = ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'"].join("; ");

const PERMISSIONS_POLICY = [
  "camera=()",
  // OSCE live voice records from the microphone on our own pages only.
  "microphone=(self)",
  "geolocation=()",
  "payment=()",
  "usb=()",
].join(", ");

const STATIC_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": PERMISSIONS_POLICY,
  "Content-Security-Policy": ENFORCED_CSP,
};

/** The browser uploads case-studio images straight to Supabase Storage. */
function supabaseOrigin(): string | null {
  const raw = process.env["SUPABASE_URL"];
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function reportOnlyPolicy(nonce: string, reportUrl: string): string {
  const connect = ["'self'", supabaseOrigin()].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    // Server-rendered style="" attributes and the <style> tags that UI
    // libraries inject at runtime are low risk; nonces can't cover them.
    "style-src 'self' 'unsafe-inline'",
    // Flashcards may show images from any https address their author gave.
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    `connect-src ${connect}`,
    "media-src 'self' blob:",
    // pdf.js runs its parser in a worker.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    // (frame-ancestors is ignored in a report-only policy; ENFORCED_CSP has it.)
    `report-uri ${reportUrl}`,
    `report-to ${REPORT_GROUP}`,
  ].join("; ");
}

/**
 * A copy of the response with the security headers added. (Some responses,
 * such as Response.redirect(), have immutable headers, so never edit in place.)
 */
export function withSecurityHeaders(
  response: Response,
  { nonce, requestUrl }: { nonce: string; requestUrl: string },
): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(STATIC_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  if ((headers.get("content-type") ?? "").includes("text/html")) {
    const reportUrl = new URL(CSP_REPORT_PATH, requestUrl).href;
    headers.set("Content-Security-Policy-Report-Only", reportOnlyPolicy(nonce, reportUrl));
    headers.set("Reporting-Endpoints", `${REPORT_GROUP}="${reportUrl}"`);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
