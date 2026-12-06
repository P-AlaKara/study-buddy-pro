import * as assert from "node:assert/strict";
import { fromCrossJSON, toCrossJSONAsync } from "seroval";

import {
  AppError,
  DEFAULT_MESSAGES,
  dbError,
  isWireAppError,
  newCorrelationId,
  reviveAppError,
  toWireError,
} from "../src/lib/errors/app-error";
import {
  classifyServerError,
  safeValidationMessage,
  toAppError,
  userMessage,
} from "../src/lib/errors/classify";
import { createDeduper } from "../src/lib/errors/dedupe";
import { fallbackCopy } from "../src/lib/errors/fallback-copy";
import { configureErrorLogging, logError } from "../src/lib/errors/log";
import { redactText, sanitizeForLog, summarizeError } from "../src/lib/errors/redact";
import { shouldRetry } from "../src/lib/errors/retry";
import { appErrorSerializationAdapter, deserializeAppError } from "../src/lib/errors/serialization";
import { createSafeServerFetch } from "../src/lib/errors/server-fetch";
import { safeRedirectPath } from "../src/features/auth/redirect";

// The plugin chain TanStack Start uses for server-function payloads: app
// adapters first, then the router's defaults (whose ShallowErrorPlugin keeps
// only an Error's message). Loaded with require because the subpath export
// isn't visible to the tests' Node module resolution.
type SerovalPlugins = NonNullable<NonNullable<Parameters<typeof toCrossJSONAsync>[1]>["plugins"]>;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const routerSsr = require("@tanstack/router-core/ssr/client") as {
  defaultSerovalPlugins: SerovalPlugins;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const routerCore = require("@tanstack/router-core") as {
  makeSerovalPlugin: (adapter: unknown) => SerovalPlugins[number];
};
const startPlugins = [
  routerCore.makeSerovalPlugin(appErrorSerializationAdapter),
  ...routerSsr.defaultSerovalPlugins,
];
async function overTheWire(value: unknown): Promise<{ json: string; revived: unknown }> {
  const json = JSON.stringify(
    await toCrossJSONAsync(value, { refs: new Map(), plugins: startPlugins }),
  );
  return {
    json,
    revived: fromCrossJSON(JSON.parse(json), { refs: new Map(), plugins: startPlugins }),
  };
}

// Shared error handling: classification, the server→browser wire format, log
// sanitising, toast de-duplication, retry policy, the browser fetch wrapper and
// the fallback-screen wording. Everything here is pure (no React, no network).

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

/** Text that must never reach a user. */
const LEAKS = [
  /select |insert |update |delete |relation "|violates|syntax error/i,
  /\bat \w+ \(|\.ts:\d+|\.js:\d+|node_modules|\/home\/|\/var\/task/i,
  /stack|TypeError|ReferenceError|undefined is not|cannot read propert/i,
  /@example\.com|sk-[a-z0-9]{6}|eyJ[a-z0-9]/i,
  /<html|<!doctype/i,
];
function assertSafe(text: string) {
  for (const pattern of LEAKS) assert.doesNotMatch(text, pattern, `leaked: ${text}`);
}

function namedError(name: string, message: string, extra: Record<string, unknown> = {}): Error {
  const error = new Error(message);
  error.name = name;
  Object.assign(error, extra);
  return error;
}

const pgError = {
  code: "42P01",
  message: 'relation "public.exam_questions" does not exist',
  details: "Key (email)=(student@example.com) already exists.",
  hint: 'Perhaps you meant to reference the table "exams".',
};

// ---------------------------------------------------------------------------
// AppError and the wire format
// ---------------------------------------------------------------------------

test("AppError defaults: stock message, status and retryability per code", () => {
  const network = new AppError(undefined, "network");
  assert.equal(network.message, "Couldn't connect. Check your connection and try again.");
  assert.equal(network.retryable, true);
  const auth = new AppError(undefined, "unauthenticated");
  assert.equal(auth.message, "Your session has expired. Sign in to continue.");
  assert.equal(auth.status, 401);
  assert.equal(auth.retryable, false);
  assert.equal(new AppError("Deck not found.", "not_found").isGeneric, false);
  assert.equal(new AppError(undefined, "unknown").isGeneric, true);
});

test("wire errors carry no stack, cause or internal detail across serialisation", async () => {
  const classified = classifyServerError(dbError(pgError));
  const wire = toWireError(classified, "abc12345");
  const { json, revived } = await overTheWire({ result: undefined, error: wire });
  assertSafe(json);
  assert.doesNotMatch(json, /"stack"|"cause"/);
  const error = (revived as { error: unknown }).error;
  assert.ok(error instanceof AppError);
  const appError = toAppError(error);
  assert.equal(appError.code, "unknown");
  assert.equal(appError.correlationId, "abc12345");
  assert.equal(appError.message, DEFAULT_MESSAGES.unknown);
});

test("a user-facing AppError survives TanStack's serializer with its wording, code and reference", async () => {
  const wire = toWireError(new AppError("This class is full.", "conflict"), "ref00001");
  const { json, revived } = await overTheWire(wire);
  assert.doesNotMatch(
    json,
    /\$TSR\/Error/,
    "must not fall through to the message-only error plugin",
  );
  assert.ok(revived instanceof AppError);
  assert.equal(revived.message, "This class is full.");
  assert.equal(revived.code, "conflict");
  assert.equal(revived.status, 409);
  assert.equal(revived.retryable, false);
  assert.equal(revived.correlationId, "ref00001");
});

test("even an unsanitised AppError only sends its five public fields", async () => {
  const raw = new AppError("We couldn't load this deck.", "unknown", {
    cause: new Error('relation "decks" does not exist'),
  });
  const { json, revived } = await overTheWire(raw);
  assertSafe(json);
  assert.doesNotMatch(json, /cause|decks"/);
  assert.equal((revived as AppError).message, "We couldn't load this deck.");
});

test("a non-AppError keeps only its message on the wire, which the browser never shows", async () => {
  const { revived } = await overTheWire(new Error("SELECT * FROM app_users"));
  assert.ok(revived instanceof Error);
  assert.equal(isWireAppError(revived), false);
  assert.equal(userMessage(revived), DEFAULT_MESSAGES.unknown);
});

test("an AppError with an unknown code from an older/newer server degrades to generic", async () => {
  const revived = deserializeAppError({
    message: "Raw thing",
    code: "made_up",
    status: 500,
    retryable: true,
    correlationId: null,
  });
  assert.equal(revived.code, "unknown");
  assert.equal(revived.message, DEFAULT_MESSAGES.unknown);
  // Plain seroval (no adapters) still revives the legacy own-property shape.
  const legacy = fromCrossJSON(
    JSON.parse(
      JSON.stringify(
        await toCrossJSONAsync(toWireError(new AppError("Deck not found.", "not_found")), {
          refs: new Map(),
        }),
      ),
    ),
    { refs: new Map() },
  );
  assert.equal(reviveAppError(legacy as never).code, "not_found");
});

test("correlation ids are short, quotable and distinct", () => {
  const ids = new Set(Array.from({ length: 200 }, () => newCorrelationId()));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.match(id, /^[a-z2-9]{8}$/);
});

// ---------------------------------------------------------------------------
// Browser-side classification
// ---------------------------------------------------------------------------

test("lost connectivity becomes the network message", () => {
  for (const message of [
    "Failed to fetch",
    "NetworkError when attempting to fetch resource.",
    "Load failed",
  ]) {
    const appError = toAppError(new TypeError(message));
    assert.equal(appError.code, "network");
    assert.equal(appError.message, "Couldn't connect. Check your connection and try again.");
  }
});

test("stale lazy chunks after a deploy ask for a reload", () => {
  const appError = toAppError(
    new TypeError("Failed to fetch dynamically imported module: /assets/x.js"),
  );
  assert.equal(appError.code, "app_updated");
});

test("aborted requests are recognised (and stay silent)", () => {
  assert.equal(toAppError(new DOMException("aborted", "AbortError")).code, "aborted");
});

test("unrecognised errors never pass their raw message through", () => {
  const nasty = [
    new Error('insert into "students" violates foreign key constraint'),
    new TypeError("Cannot read properties of undefined (reading 'id')"),
    new Error("ENOENT: /var/task/src/server/auth/config.server.ts:21"),
    "plain string with student@example.com",
    { message: "sk-live-abcdefghijklmnop" },
    null,
    42,
  ];
  for (const error of nasty) {
    const message = userMessage(error);
    assertSafe(message);
    assert.equal(message, DEFAULT_MESSAGES.unknown);
  }
});

test("userMessage prefers the screen's wording over generic text, but not over actionable text", () => {
  assert.equal(
    userMessage(new Error("boom"), "We couldn't save the card."),
    "We couldn't save the card.",
  );
  assert.equal(
    userMessage(new AppError(undefined, "unknown"), "We couldn't save the card."),
    "We couldn't save the card.",
  );
  assert.equal(
    userMessage(new TypeError("Failed to fetch"), "We couldn't save the card."),
    DEFAULT_MESSAGES.network,
  );
  assert.equal(
    userMessage(new AppError("Deck not found.", "not_found"), "We couldn't save the card."),
    "Deck not found.",
  );
});

// ---------------------------------------------------------------------------
// Server-side classification
// ---------------------------------------------------------------------------

test("expired authentication maps to the session-expired message", () => {
  const appError = classifyServerError(namedError("UnauthorizedError", "Unauthorized"));
  assert.equal(appError.code, "unauthenticated");
  assert.equal(appError.status, 401);
  assert.equal(appError.message, "Your session has expired. Sign in to continue.");
});

test("invalid requests keep authored validation sentences only", () => {
  const authored = namedError("ZodError", "[]", {
    issues: [{ message: "Enter a valid email address.", path: ["email"] }],
  });
  assert.equal(classifyServerError(authored).message, "Enter a valid email address.");
  assert.equal(classifyServerError(authored).code, "validation");
  const libraryDefault = namedError("ZodError", "[]", {
    issues: [{ message: "Expected string, received number", path: ["deckId"] }],
  });
  assert.equal(classifyServerError(libraryDefault).message, DEFAULT_MESSAGES.validation);
  assert.equal(safeValidationMessage([{ message: "Required" }]), DEFAULT_MESSAGES.validation);
  // TanStack Start's Standard Schema failure format
  const standard = new Error(
    JSON.stringify([{ message: "Use at least 8 characters.", path: ["password"] }], null, 2),
  );
  assert.equal(classifyServerError(standard).code, "validation");
  assert.equal(classifyServerError(standard).message, "Use at least 8 characters.");
});

test("database failures are generic for users, timeouts are timeouts", () => {
  const appError = classifyServerError(pgError);
  assert.equal(appError.code, "unknown");
  assertSafe(appError.message);
  assert.equal(classifyServerError({ ...pgError, code: "57014" }).code, "timeout");
  const wrapped = dbError(pgError, "We couldn't load this deck.");
  assert.equal(classifyServerError(wrapped).message, "We couldn't load this deck.");
  assert.equal(wrapped.cause, pgError, "the original error stays available for the logs");
});

test("AI outages become ai_unavailable without provider detail", () => {
  const openai = namedError(
    "OpenAIGenerationError",
    "The AI service is temporarily unavailable. Your progress is saved — try again.",
    { code: "provider" },
  );
  const fromOpenAI = classifyServerError(openai);
  assert.equal(fromOpenAI.code, "ai_unavailable");
  assert.equal(fromOpenAI.retryable, true);
  assert.match(fromOpenAI.message, /progress is saved/);

  const gemini = namedError(
    "GeminiGenerationError",
    "The AI response did not match the required format.",
    {
      code: "invalid_output",
    },
  );
  assert.equal(
    classifyServerError(gemini).message,
    "The AI returned an unexpected response. Please try again.",
  );

  const unconfigured = classifyServerError(
    namedError("OpenAIGenerationError", "AI generation is not configured.", {
      code: "unconfigured",
    }),
  );
  assert.doesNotMatch(unconfigured.message, /configured/);
  assert.equal(unconfigured.retryable, false);
});

test("HTTP-status errors and plain bugs are classified without their text", () => {
  const tooLarge = classifyServerError(
    namedError("HTTPError", "Payload Too Large", { statusCode: 413 }),
  );
  assert.equal(tooLarge.code, "payload_too_large");
  const bug = classifyServerError(
    new Error("Missing Supabase environment variable(s): SUPABASE_URL"),
  );
  assert.equal(bug.code, "unknown");
  assert.equal(bug.message, DEFAULT_MESSAGES.unknown);
  const dependencyDown = classifyServerError(new TypeError("fetch failed"));
  assert.equal(dependencyDown.code, "unavailable");
});

test("AppErrors thrown deliberately keep their wording", () => {
  const appError = classifyServerError(new AppError("Only coaches can do that.", "forbidden"));
  assert.equal(appError.message, "Only coaches can do that.");
  assert.equal(appError.status, 403);
});

// ---------------------------------------------------------------------------
// Log sanitising
// ---------------------------------------------------------------------------

test("redactText scrubs credentials and personal data", () => {
  const text = redactText(
    "user student@example.com token eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM0NTY.abcdefghijkl " +
      "Bearer abc.def.ghijklmnop sk-proj-ABCDEFGHIJKLMNOP AIzaSyA1234567890abcdefghij " +
      "postgres://admin:hunter2@db.example.org/main password=hunter2 " +
      "Key (email)=(student@example.com) already exists. call +250 788 123 456",
  );
  for (const secret of [
    "student@example.com",
    "hunter2",
    "sk-proj",
    "AIzaSy",
    "eyJhbGci",
    "788 123",
  ]) {
    assert.ok(!text.includes(secret), `still contains ${secret}: ${text}`);
  }
  assert.match(text, /Key \(email\)=\(\[redacted\]\)/);
});

test("sanitizeForLog drops secrets, reduces uploaded content to sizes and stays bounded", () => {
  const lecture = "Myocardial infarction notes ".repeat(200);
  const circular: Record<string, unknown> = { examId: "e1" };
  circular["self"] = circular;
  const out = sanitizeForLog({
    password: "hunter2",
    authorization: "Bearer abc",
    email: "student@example.com",
    content: lecture,
    documents: [{ name: "cardio.pdf", text: lecture }],
    responseText: "my exam answer",
    examId: "e1",
    nested: { a: { b: { c: { d: { e: "deep" } } } } },
    list: Array.from({ length: 50 }, (_, i) => i),
    circular,
  }) as Record<string, unknown>;
  const json = JSON.stringify(out);
  assert.ok(!json.includes("hunter2"));
  assert.ok(!json.includes("student@example.com"));
  assert.ok(!json.includes("Myocardial"), "document text must not be logged");
  assert.equal(out["content"], `[omitted: ${lecture.length} chars]`);
  assert.equal(out["examId"], "e1");
  assert.ok(json.includes("[circular]"));
  assert.ok((out["list"] as unknown[]).length <= 21);
  assert.ok(json.length < 4000);
});

test("summarizeError keeps the cause chain for diagnosis, scrubbed", () => {
  const error = new Error("save failed", { cause: dbError(pgError) });
  const summary = summarizeError(error) as { cause?: { cause?: { message: string } } };
  assert.ok(summary.cause?.cause?.message.includes("relation"));
  assert.ok(!JSON.stringify(summary).includes("student@example.com"));
});

test("logError writes one structured entry with a correlation id and the right level", () => {
  const entries: Array<{ entry: Record<string, unknown>; level: string }> = [];
  configureErrorLogging({ sink: (entry, level) => entries.push({ entry, level }) });
  try {
    const id = logError({
      scope: "Exam generator: upload",
      error: dbError(pgError),
      appError: new AppError(undefined, "unknown"),
      context: { examId: "e1", extractedText: "lecture text", email: "student@example.com" },
    });
    logError({
      scope: "Auth: sign in",
      error: new Error("bad"),
      appError: new AppError(undefined, "validation"),
    });
    assert.equal(entries.length, 2);
    const first = entries[0]!;
    assert.equal(first.entry["correlationId"], id);
    assert.equal(first.entry["code"], "unknown");
    assert.equal(first.level, "error");
    assert.equal(entries[1]!.level, "warn");
    const json = JSON.stringify(first.entry);
    assert.ok(!json.includes("lecture text"));
    assert.ok(!json.includes("student@example.com"));
  } finally {
    configureErrorLogging({ sink: null });
  }
});

// ---------------------------------------------------------------------------
// Notifications, retries, transport
// ---------------------------------------------------------------------------

test("the toast de-duplicator shows a message once per window", () => {
  const deduper = createDeduper(4000, 3);
  assert.equal(deduper.shouldShow("network", 0), true);
  assert.equal(deduper.shouldShow("network", 1000), false);
  assert.equal(deduper.shouldShow("network", 3999), false);
  assert.equal(deduper.shouldShow("network", 4000), true);
  assert.equal(deduper.shouldShow("other", 4000), true);
  for (let i = 0; i < 10; i++) deduper.shouldShow(`burst-${i}`, 5000);
  assert.equal(deduper.shouldShow("burst-9", 5001), false, "recent keys survive the size cap");
});

test("retry policy: transient failures retry, user and auth errors never do", () => {
  assert.equal(shouldRetry(0, new TypeError("Failed to fetch")), true);
  assert.equal(shouldRetry(1, new TypeError("Failed to fetch")), true);
  assert.equal(shouldRetry(2, new TypeError("Failed to fetch")), false);
  assert.equal(shouldRetry(0, new AppError(undefined, "unauthenticated")), false);
  assert.equal(shouldRetry(0, new AppError("Bad input.", "validation")), false);
  assert.equal(shouldRetry(0, new AppError(undefined, "unknown")), true);
  assert.equal(shouldRetry(1, new AppError(undefined, "unknown")), false);
});

function response(status: number, body: string, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

test("server-function fetch: offline and aborted requests become AppErrors", async () => {
  const offline = createSafeServerFetch(async () => {
    throw new TypeError("Failed to fetch");
  });
  await assert.rejects(offline("/_serverFn/x"), (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.code, "network");
    return true;
  });
  const aborted = createSafeServerFetch(async () => {
    throw new DOMException("The user aborted a request.", "AbortError");
  });
  await assert.rejects(
    aborted("/_serverFn/x"),
    (error: unknown) => (error as AppError).code === "aborted",
  );
});

test("server-function fetch: host error pages never become the message", async () => {
  const cases: Array<[Response, string]> = [
    [
      response(413, "<!doctype html><html><body>Request Entity Too Large</body></html>", {
        "content-type": "text/html",
      }),
      "payload_too_large",
    ],
    [
      response(504, "<html>FUNCTION_INVOCATION_TIMEOUT</html>", { "content-type": "text/html" }),
      "timeout",
    ],
    [
      response(500, '{"status":500,"unhandled":true,"message":"HTTPError"}', {
        "content-type": "application/json",
      }),
      "unavailable",
    ],
    [response(401, "Unauthorized", { "content-type": "text/plain" }), "unauthenticated"],
    [response(403, "Forbidden", { "content-type": "text/plain" }), "forbidden"],
  ];
  for (const [res, code] of cases) {
    const fetcher = createSafeServerFetch(async () => res);
    await assert.rejects(fetcher("/_serverFn/x"), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, code);
      assertSafe(error.message);
      return true;
    });
  }
});

test("server-function fetch: successes and serialised errors pass through untouched", async () => {
  const ok = response(200, "{}", { "content-type": "application/json" });
  assert.equal(await createSafeServerFetch(async () => ok)("/_serverFn/x"), ok);
  const serialised = response(404, "{}", {
    "content-type": "application/json",
    "x-tss-serialized": "true",
  });
  assert.equal(await createSafeServerFetch(async () => serialised)("/_serverFn/x"), serialised);
});

// ---------------------------------------------------------------------------
// Error screens and sign-in return path
// ---------------------------------------------------------------------------

test("fallback screens choose wording and recovery by failure kind", () => {
  const options = { where: "page", canRetry: true };
  assert.equal(fallbackCopy(new AppError(undefined, "unauthenticated"), options).action, "sign_in");
  assert.equal(fallbackCopy(new AppError(undefined, "app_updated"), options).action, "reload");
  assert.equal(fallbackCopy(toAppError(new TypeError("Failed to fetch")), options).action, "retry");
  assert.equal(fallbackCopy(new AppError(undefined, "not_found"), options).action, "none");
  const crash = fallbackCopy(
    toAppError(new TypeError("Cannot read properties of undefined (reading 'map')")),
    options,
  );
  assert.equal(crash.title, "This page didn't load");
  assert.equal(crash.body, DEFAULT_MESSAGES.unknown);
  assert.equal(crash.showReference, true);
  assertSafe(`${crash.title} ${crash.body}`);
  assert.equal(
    fallbackCopy(new AppError(undefined, "unknown"), { where: "section", canRetry: false }).action,
    "reload",
  );
});

test("sign-in redirect only accepts same-site paths", () => {
  assert.equal(safeRedirectPath("/cases/abc?level=2"), "/cases/abc?level=2");
  for (const bad of [
    "//evil.com",
    "https://evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "/login?x=1",
    "",
    42,
    "/%0d\n",
  ]) {
    assert.equal(safeRedirectPath(bad), undefined, String(bad));
  }
});

async function main() {
  let failed = 0;
  for (const t of tests) {
    try {
      await t.run();
      console.log(`  ok   ${t.name}`);
    } catch (error) {
      failed++;
      console.error(`  FAIL ${t.name}`);
      console.error(error instanceof Error ? error.message : error);
    }
  }
  console.log(`\nerrors: ${tests.length - failed}/${tests.length} passed`);
  if (failed) process.exit(1);
}

void main();
