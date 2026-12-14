// Receives Content-Security-Policy violation reports (see security-headers.ts).
// Each violation is written as one compact line to the server log (searchable
// in Vercel as "CSP report") and counted in the csp_reports table, because
// Vercel keeps runtime logs only briefly. Review the table in the Supabase
// dashboard before switching the policy from report-only to enforced.
//
// Browsers send two formats: the older report-uri one (application/csp-report,
// {"csp-report": {...}}) and the Reporting API one (application/reports+json,
// [{type: "csp-violation", body: {...}}]). Anyone can post here, so the body is
// size-capped, URLs are reduced to origin + path, each server instance handles
// at most HANDLED_PER_MINUTE violations a minute, and the table itself is
// capped (see the csp_reports migration). Violations caused by browser
// extensions, or claiming to come from another site, are logged but not saved.

const MAX_BODY_BYTES = 16 * 1024;
const HANDLED_PER_MINUTE = 60;

export interface Violation {
  page: string | undefined;
  directive: string | undefined;
  blocked: string | undefined;
  source: string | undefined;
  line: number | undefined;
  sample: string | undefined;
  disposition: string | undefined;
}

/** Arguments of the csp_report_record() database function. */
export interface CspRecordArgs {
  p_directive: string | null;
  p_blocked: string | null;
  p_source: string | null;
  p_sample: string | null;
  p_line: number | null;
  p_page: string | null;
  p_disposition: string | null;
}

export type CspReportStore = (args: CspRecordArgs) => Promise<void>;

/**
 * Web pages keep origin + path (query strings and fragments can carry tokens).
 * Other schemes (extensions, data:, blob:) keep only the scheme and host.
 * Keywords such as "inline" and "eval" are kept as they are.
 */
export function cleanUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return `${url.origin}${url.pathname}`.slice(0, 300);
    }
    return `${url.protocol}${url.host ? `//${url.host}` : ""}`.slice(0, 120);
  } catch {
    return value.slice(0, 60);
  }
}

function text(value: unknown, max = 120): string | undefined {
  return typeof value === "string" && value ? value.slice(0, max) : undefined;
}

function fromLegacy(report: Record<string, unknown>): Violation {
  return {
    page: cleanUrl(report["document-uri"]),
    directive: text(report["effective-directive"] ?? report["violated-directive"]),
    blocked: cleanUrl(report["blocked-uri"]),
    source: cleanUrl(report["source-file"]),
    line: typeof report["line-number"] === "number" ? report["line-number"] : undefined,
    sample: text(report["script-sample"], 80),
    disposition: text(report["disposition"]),
  };
}

function fromReportingApi(body: Record<string, unknown>): Violation {
  return {
    page: cleanUrl(body["documentURL"]),
    directive: text(body["effectiveDirective"]),
    blocked: cleanUrl(body["blockedURL"]),
    source: cleanUrl(body["sourceFile"]),
    line: typeof body["lineNumber"] === "number" ? body["lineNumber"] : undefined,
    sample: text(body["sample"], 80),
    disposition: text(body["disposition"]),
  };
}

export function parseViolations(payload: unknown): Violation[] {
  if (Array.isArray(payload)) {
    return payload
      .filter(
        (entry): entry is { type: string; body: Record<string, unknown> } =>
          !!entry &&
          typeof entry === "object" &&
          (entry as { type?: unknown }).type === "csp-violation" &&
          !!(entry as { body?: unknown }).body &&
          typeof (entry as { body?: unknown }).body === "object",
      )
      .slice(0, 10)
      .map((entry) => fromReportingApi(entry.body));
  }
  if (payload && typeof payload === "object" && "csp-report" in payload) {
    const report = (payload as { "csp-report": unknown })["csp-report"];
    if (report && typeof report === "object")
      return [fromLegacy(report as Record<string, unknown>)];
  }
  return [];
}

const EXTENSION_SCHEME = /^(?:chrome|moz|safari|safari-web|ms-browser)-extension:/i;

/** The hosts this request was addressed to (the site the report is about). */
export function requestHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  try {
    hosts.add(new URL(request.url).host.toLowerCase());
  } catch {
    // Relative or malformed URL: rely on the headers below.
  }
  for (const name of ["host", "x-forwarded-host"]) {
    const value = request.headers.get(name)?.split(",")[0]?.trim().toLowerCase();
    if (value) hosts.add(value);
  }
  return hosts;
}

/**
 * Save only violations from pages on this site that aren't caused by a
 * browser extension. Extensions inject scripts and styles the app never asked
 * for, and anyone can post a report claiming to be from any page.
 */
export function shouldStore(violation: Violation, siteHosts: Set<string>): boolean {
  if (!violation.page) return false;
  if (violation.blocked && EXTENSION_SCHEME.test(violation.blocked)) return false;
  if (violation.source && EXTENSION_SCHEME.test(violation.source)) return false;
  try {
    return siteHosts.has(new URL(violation.page).host.toLowerCase());
  } catch {
    return false;
  }
}

export function toRecordArgs(violation: Violation): CspRecordArgs {
  return {
    p_directive: violation.directive ?? null,
    p_blocked: violation.blocked ?? null,
    p_source: violation.source ?? null,
    p_sample: violation.sample ?? null,
    p_line: violation.line ?? null,
    p_page: violation.page ?? null,
    p_disposition: violation.disposition ?? null,
  };
}

async function storeInSupabase(args: CspRecordArgs): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
  };
  const { error } = await db.rpc("csp_report_record", { ...args });
  if (error) throw error;
}

async function readCapped(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message).slice(0, 200);
  }
  return String(error).slice(0, 200);
}

/** Builds the endpoint handler. Tests pass their own store. */
export function createCspReportHandler(store: CspReportStore = storeInSupabase) {
  let windowStart = 0;
  let handledInWindow = 0;

  function allow(now: number): boolean {
    if (now - windowStart >= 60_000) {
      windowStart = now;
      handledInWindow = 0;
    }
    handledInWindow += 1;
    return handledInWindow <= HANDLED_PER_MINUTE;
  }

  return async function handleCspReport(request: Request): Promise<Response> {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }
    const raw = await readCapped(request);
    if (raw === null) return new Response(null, { status: 413 });

    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return new Response(null, { status: 400 });
    }

    const now = Date.now();
    const hosts = requestHosts(request);
    const saves: Promise<void>[] = [];
    for (const violation of parseViolations(payload)) {
      if (!allow(now)) break;
      console.warn(JSON.stringify({ scope: "CSP report", ...violation }));
      if (shouldStore(violation, hosts)) saves.push(store(toRecordArgs(violation)));
    }

    // Awaited so the serverless function isn't frozen before the write lands.
    // A failed save (e.g. before the migration is applied) is logged, never
    // reported to the browser.
    for (const result of await Promise.allSettled(saves)) {
      if (result.status === "rejected") {
        console.warn(
          JSON.stringify({ scope: "CSP report not saved", error: errorMessage(result.reason) }),
        );
      }
    }
    return new Response(null, { status: 204 });
  };
}

export const handleCspReport = createCspReportHandler();
