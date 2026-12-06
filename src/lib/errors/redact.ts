// Scrubs secrets, personal data and document content out of anything that is
// about to be written to a log. Logs keep enough to diagnose a failure (error
// names, codes, statuses, ids, sizes) but never credentials, emails, tokens,
// uploaded study material or free-text answers.

const MAX_STRING = 600;
const MAX_DEPTH = 4;
const MAX_ARRAY_ITEMS = 20;
const MAX_KEYS = 40;

/** Keys whose values are secrets or identity: never logged. */
const SECRET_KEY =
  /pass(word|wd|phrase)?$|secret|token|authorization|cookie|api[-_]?key|apikey|credential|jwt|signature|private[-_]?key|service[-_]?role|^session$|^email$|phone|password_hash/i;

/**
 * Keys that hold user-authored or uploaded text: logged only as a size, so a
 * failed upload never copies lecture notes or exam answers into the logs.
 */
const CONTENT_KEY =
  /^(content|contents|text|body|document|documents|material|source[-_]?text|extracted([-_]?text)?|transcript|prompt|answer|answers|response|notes|message[-_]?text|utterance|input|raw|html|markdown|units|pages|slides|base64|data[-_]?url|file[-_]?data)$/i;

const TEXT_PATTERNS: Array<[RegExp, string]> = [
  // JWTs and bearer tokens
  [/\beyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]{6,}/g, "[jwt]"],
  [/\b(bearer|basic)\s+[\w.~+/=-]{8,}/gi, "$1 [redacted]"],
  // Provider keys (OpenAI, Google, Supabase service keys, generic sk_)
  [/\bsk-[\w-]{12,}/g, "[api-key]"],
  [/\bAIza[\w-]{20,}/g, "[api-key]"],
  [/\b(sb|sbp)_[\w-]{20,}/g, "[api-key]"],
  // Credentials embedded in URLs
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s/@]+@/gi, "$1[redacted]@"],
  // key=value secrets in query strings / messages
  [
    /\b(password|passwd|token|secret|api[-_]?key|apikey|access_token|refresh_token)=([^\s&"']+)/gi,
    "$1=[redacted]",
  ],
  // Postgres detail: Key (email)=(someone@example.com) already exists.
  [/\bKey \(([^)]{1,80})\)=\(([^)]*)\)/g, "Key ($1)=([redacted])"],
  // Email addresses
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  // International phone numbers (bare digit runs are left alone: they are
  // usually ids or timestamps, which logs need)
  [/\+\d[\d ()-]{7,}\d/g, "[phone]"],
];

export function redactText(value: string, maxLength = MAX_STRING): string {
  let text = value;
  for (const [pattern, replacement] of TEXT_PATTERNS) text = text.replace(pattern, replacement);
  if (text.length > maxLength) {
    text = `${text.slice(0, maxLength)}… [${text.length - maxLength} more chars]`;
  }
  return text;
}

function describeSize(value: unknown): string {
  if (typeof value === "string") return `[omitted: ${value.length} chars]`;
  if (Array.isArray(value)) return `[omitted: ${value.length} items]`;
  if (value instanceof ArrayBuffer) return `[omitted: ${value.byteLength} bytes]`;
  if (ArrayBuffer.isView(value)) return `[omitted: ${value.byteLength} bytes]`;
  if (value && typeof value === "object") return "[omitted]";
  return "[omitted]";
}

/**
 * Deep-copy a log context with secrets removed, user content reduced to sizes,
 * remaining strings scrubbed and everything bounded in size and depth.
 */
export function sanitizeForLog(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactText(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function" || typeof value === "symbol") return undefined;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return summarizeError(value);
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return describeSize(value);
  if (typeof Blob !== "undefined" && value instanceof Blob) {
    return { blob: true, size: value.size, type: value.type };
  }
  if (typeof value !== "object") return String(value);
  if (seen.has(value)) return "[circular]";
  if (depth >= MAX_DEPTH) return Array.isArray(value) ? `[array(${value.length})]` : "[object]";
  seen.add(value);

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeForLog(item, depth + 1, seen));
    if (value.length > MAX_ARRAY_ITEMS) items.push(`[+${value.length - MAX_ARRAY_ITEMS} more]`);
    return items;
  }

  const out: Record<string, unknown> = {};
  const entries = Object.entries(value as Record<string, unknown>);
  for (const [key, entry] of entries.slice(0, MAX_KEYS)) {
    if (SECRET_KEY.test(key)) {
      out[key] = entry === undefined || entry === null ? entry : "[redacted]";
    } else if (CONTENT_KEY.test(key)) {
      out[key] = entry === undefined || entry === null ? entry : describeSize(entry);
    } else {
      out[key] = sanitizeForLog(entry, depth + 1, seen);
    }
  }
  if (entries.length > MAX_KEYS) out["…"] = `${entries.length - MAX_KEYS} more keys`;
  return out;
}

export interface ErrorSummary {
  name: string;
  message: string;
  code?: string | number;
  status?: number;
  stack?: string;
  cause?: ErrorSummary | string;
}

/**
 * A log-safe description of an error and its cause chain. Stacks are kept
 * (they live in server logs and the developer console only, never in the UI)
 * but messages are scrubbed.
 */
export function summarizeError(
  error: unknown,
  includeStack = true,
  depth = 0,
): ErrorSummary | string {
  if (!(error instanceof Error)) {
    if (error && typeof error === "object") {
      const { message, code, details, hint } = error as Record<string, unknown>;
      if (typeof message === "string") {
        const summary: ErrorSummary = { name: "Object", message: redactText(message) };
        if (typeof code === "string" || typeof code === "number") summary.code = code;
        if (typeof details === "string")
          summary.message += ` | details: ${redactText(details, 200)}`;
        if (typeof hint === "string") summary.message += ` | hint: ${redactText(hint, 200)}`;
        return summary;
      }
    }
    return redactText(typeof error === "string" ? error : safeStringify(error), 300);
  }
  const summary: ErrorSummary = { name: error.name, message: redactText(error.message) };
  const { code, status, statusCode, details, hint } = error as unknown as Record<string, unknown>;
  if (typeof code === "string" || typeof code === "number") summary.code = code;
  const httpStatus = typeof status === "number" ? status : statusCode;
  if (typeof httpStatus === "number") summary.status = httpStatus;
  if (typeof details === "string") summary.message += ` | details: ${redactText(details, 200)}`;
  if (typeof hint === "string") summary.message += ` | hint: ${redactText(hint, 200)}`;
  if (includeStack && error.stack) summary.stack = redactText(error.stack, 2_000);
  if (error.cause !== undefined && depth < 4) {
    summary.cause = summarizeError(error.cause, includeStack, depth + 1);
  }
  return summary;
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
