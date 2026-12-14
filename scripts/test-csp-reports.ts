// CSP report tests: the endpoint's parsing, URL cleaning and filtering (with a
// fake store), and the database layer (csp_reports + csp_report_record: dedupe,
// truncation, row cap, 30-day sweep, privileges), run against a real
// PostgreSQL 17 with the full migration chain applied (see
// gamification/pg-harness.ts). Run with `npm run test:csp-reports`.
import * as assert from "node:assert/strict";
import type postgres from "postgres";
import { startTestDatabase, type TestDatabase } from "./gamification/pg-harness";
import {
  cleanUrl,
  createCspReportHandler,
  parseViolations,
  requestHosts,
  shouldStore,
  toRecordArgs,
  type CspRecordArgs,
  type Violation,
} from "../src/server/http/csp-report";

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

const MIGRATION = "20261214120000_csp_reports.sql";
const SITE = "https://www.jualearn.com";
const ENDPOINT = `${SITE}/api/csp-report`;

function violation(overrides: Partial<Violation> = {}): Violation {
  return {
    page: `${SITE}/exams`,
    directive: "connect-src",
    blocked: "https://api.example.com/v1",
    source: `${SITE}/assets/index-abc.js`,
    line: 12,
    sample: undefined,
    disposition: "report",
    ...overrides,
  };
}

function legacyReport(fields: Record<string, unknown> = {}) {
  return {
    "csp-report": {
      "document-uri": `${SITE}/exams?token=secret#frag`,
      "effective-directive": "connect-src",
      "blocked-uri": "https://api.example.com/v1?key=abc",
      "source-file": `${SITE}/assets/index-abc.js`,
      "line-number": 12,
      disposition: "report",
      ...fields,
    },
  };
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/csp-report", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Run with console.warn silenced; returns what would have been logged. */
async function quietly<T>(run: () => Promise<T>): Promise<{ result: T; logs: string[] }> {
  const original = console.warn;
  const logs: string[] = [];
  console.warn = (...args: unknown[]) => logs.push(args.map(String).join(" "));
  try {
    return { result: await run(), logs };
  } finally {
    console.warn = original;
  }
}

// ===========================================================================
// Endpoint
// ===========================================================================

test("urls: pages keep origin + path; other schemes keep scheme + host", () => {
  assert.equal(cleanUrl(`${SITE}/exams/42?token=x#y`), `${SITE}/exams/42`);
  assert.equal(cleanUrl("chrome-extension://abcdef/content.js"), "chrome-extension://abcdef");
  assert.equal(cleanUrl("moz-extension://1234-5678/inject.js"), "moz-extension://1234-5678");
  assert.equal(cleanUrl("data:image/png;base64,AAAA"), "data:");
  assert.equal(cleanUrl("blob:https://www.jualearn.com/0b1c"), "blob:");
  assert.equal(cleanUrl("inline"), "inline");
  assert.equal(cleanUrl("eval"), "eval");
  assert.equal(cleanUrl(""), undefined);
  assert.equal(cleanUrl(42), undefined);
});

test("parse: both report formats, junk ignored, at most 10 per post", () => {
  const legacy = parseViolations(legacyReport());
  assert.equal(legacy.length, 1);
  assert.deepEqual(legacy[0], {
    page: `${SITE}/exams`,
    directive: "connect-src",
    blocked: "https://api.example.com/v1",
    source: `${SITE}/assets/index-abc.js`,
    line: 12,
    sample: undefined,
    disposition: "report",
  });

  const modern = parseViolations([
    {
      type: "csp-violation",
      body: {
        documentURL: `${SITE}/anatomy`,
        effectiveDirective: "script-src-elem",
        blockedURL: "inline",
        sample: "console.log(1)",
        disposition: "report",
      },
    },
    { type: "deprecation", body: {} },
    { type: "csp-violation", body: null },
    null,
  ]);
  assert.equal(modern.length, 1);
  assert.equal(modern[0]!.directive, "script-src-elem");
  assert.equal(modern[0]!.blocked, "inline");
  assert.equal(modern[0]!.sample, "console.log(1)");

  const many = Array.from({ length: 25 }, () => ({
    type: "csp-violation",
    body: { documentURL: SITE },
  }));
  assert.equal(parseViolations(many).length, 10);
  assert.deepEqual(parseViolations({ hello: "world" }), []);
  assert.deepEqual(parseViolations("text"), []);
});

test("filter: only this site's pages, never browser extensions", () => {
  const hosts = new Set(["www.jualearn.com"]);
  assert.equal(shouldStore(violation(), hosts), true);
  assert.equal(shouldStore(violation({ page: "https://evil.example/x" }), hosts), false);
  assert.equal(shouldStore(violation({ page: undefined }), hosts), false);
  assert.equal(shouldStore(violation({ page: "inline" }), hosts), false);
  assert.equal(shouldStore(violation({ blocked: "chrome-extension://abc" }), hosts), false);
  assert.equal(shouldStore(violation({ source: "moz-extension://abc" }), hosts), false);
  assert.equal(shouldStore(violation({ blocked: "safari-web-extension://abc" }), hosts), false);
  assert.equal(shouldStore(violation({ blocked: "inline", source: undefined }), hosts), true);
});

test("filter: the site is read from the request URL and host headers", () => {
  const hosts = requestHosts(
    new Request("http://localhost:3000/api/csp-report", {
      headers: { host: "WWW.Jualearn.com", "x-forwarded-host": "preview.vercel.app, other" },
    }),
  );
  assert.deepEqual([...hosts].sort(), ["localhost:3000", "preview.vercel.app", "www.jualearn.com"]);
});

test("args: every violation field maps to a function argument", () => {
  assert.deepEqual(toRecordArgs(violation({ sample: undefined, line: undefined })), {
    p_directive: "connect-src",
    p_blocked: "https://api.example.com/v1",
    p_source: `${SITE}/assets/index-abc.js`,
    p_sample: null,
    p_line: null,
    p_page: `${SITE}/exams`,
    p_disposition: "report",
  });
});

test("handler: saves site violations, logs everything, answers 204", async () => {
  const saved: CspRecordArgs[] = [];
  const handle = createCspReportHandler(async (args) => {
    saved.push(args);
  });
  const { result, logs } = await quietly(() => handle(post(legacyReport())));
  assert.equal(result.status, 204);
  assert.equal(saved.length, 1);
  assert.equal(saved[0]!.p_page, `${SITE}/exams`);
  assert.equal(saved[0]!.p_blocked, "https://api.example.com/v1");
  assert.equal(logs.length, 1);
  assert.match(logs[0]!, /"scope":"CSP report"/);
  assert.doesNotMatch(logs[0]!, /secret|key=abc/);

  const { logs: extensionLogs } = await quietly(() =>
    handle(post(legacyReport({ "blocked-uri": "chrome-extension://abc/x.js" }))),
  );
  const { logs: foreignLogs } = await quietly(() =>
    handle(post(legacyReport({ "document-uri": "https://evil.example/" }))),
  );
  assert.equal(saved.length, 1, "extension and foreign reports are not saved");
  assert.equal(extensionLogs.length, 1, "but they are still logged");
  assert.match(extensionLogs[0]!, /chrome-extension:\/\/abc"/);
  assert.equal(foreignLogs.length, 1);
});

test("handler: a failing store is logged, never surfaced", async () => {
  const handle = createCspReportHandler(async () => {
    throw { message: 'relation "public.csp_reports" does not exist' };
  });
  const { result, logs } = await quietly(() => handle(post(legacyReport())));
  assert.equal(result.status, 204);
  assert.equal(logs.length, 2);
  assert.match(logs[1]!, /"scope":"CSP report not saved".*does not exist/);
});

test("handler: bad method, bad JSON and oversized bodies are refused", async () => {
  const handle = createCspReportHandler(async () => {
    throw new Error("store should not be called");
  });
  const get = await handle(new Request(ENDPOINT));
  assert.equal(get.status, 405);
  assert.equal(get.headers.get("allow"), "POST");
  assert.equal((await handle(post("{not json"))).status, 400);
  assert.equal((await handle(post("x".repeat(20 * 1024)))).status, 413);
});

test("handler: at most 60 violations a minute per instance", async () => {
  let saves = 0;
  const handle = createCspReportHandler(async () => {
    saves += 1;
  });
  const batch = Array.from({ length: 10 }, (_, i) => ({
    type: "csp-violation",
    body: { documentURL: `${SITE}/p${i}`, effectiveDirective: "img-src", blockedURL: "data" },
  }));
  const { logs } = await quietly(async () => {
    for (let i = 0; i < 8; i++) await handle(post(batch));
  });
  assert.equal(saves, 60);
  assert.equal(logs.length, 60);
});

// ===========================================================================
// Database
// ===========================================================================

let db: TestDatabase;
let sql: postgres.Sql;

async function asRole<T = Record<string, unknown>>(
  role: "service_role" | "anon" | "authenticated",
  query: string,
  params: unknown[] = [],
): Promise<T[]> {
  return sql.begin(async (tx) => {
    await tx.unsafe(`SET LOCAL ROLE ${role}`);
    return (await tx.unsafe(query, params as never[])) as unknown as T[];
  }) as Promise<T[]>;
}

async function rejectsWith(promise: Promise<unknown>, pattern: RegExp) {
  await assert.rejects(promise, (error: Error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

/** Calls the function by argument name, exactly as supabase-js rpc() does. */
async function record(
  args: CspRecordArgs,
  role: "service_role" | "anon" | "authenticated" = "service_role",
): Promise<boolean> {
  const names = Object.keys(args) as (keyof CspRecordArgs)[];
  const list = names
    .map((name, i) => `${name} => $${i + 1}::${name === "p_line" ? "integer" : "text"}`)
    .join(", ");
  const rows = await asRole<{ ok: boolean }>(
    role,
    `select public.csp_report_record(${list}) as ok`,
    names.map((name) => args[name]),
  );
  return rows[0]!.ok;
}

type Row = {
  directive: string | null;
  blocked: string | null;
  source: string | null;
  sample: string | null;
  line: number | null;
  example_page: string | null;
  hits: number;
  first_seen: Date;
  last_seen: Date;
};
const rows = () => sql<Row[]>`select * from public.csp_reports order by first_seen, key`;
const reset = () => sql`truncate public.csp_reports`;

test("db: the same violation is counted, a different one gets its own row", async () => {
  await reset();
  const first = toRecordArgs(violation());
  assert.equal(await record(first), true);
  assert.equal(await record({ ...first, p_page: `${SITE}/exams/other`, p_line: 99 }), true);
  let all = await rows();
  assert.equal(all.length, 1);
  assert.equal(all[0]!.hits, 2);
  assert.equal(all[0]!.example_page, `${SITE}/exams/other`, "keeps the latest page");
  assert.equal(all[0]!.line, 99);
  assert.ok(all[0]!.last_seen >= all[0]!.first_seen);

  // A missing page or line on a later hit keeps the earlier one.
  assert.equal(await record({ ...first, p_page: null, p_line: null }), true);
  all = await rows();
  assert.equal(all[0]!.hits, 3);
  assert.equal(all[0]!.example_page, `${SITE}/exams/other`);
  assert.equal(all[0]!.line, 99);

  assert.equal(await record({ ...first, p_sample: "fetch('/x')" }), true);
  assert.equal(await record({ ...first, p_directive: "img-src" }), true);
  assert.equal((await rows()).length, 3);
});

test("db: long values are trimmed, empty strings and wild lines become null", async () => {
  await reset();
  assert.equal(
    await record({
      p_directive: "d".repeat(500),
      p_blocked: "b".repeat(1000),
      p_source: "",
      p_sample: "s".repeat(500),
      p_line: -5,
      p_page: "p".repeat(1000),
      p_disposition: "x".repeat(100),
    }),
    true,
  );
  const [row] = await rows();
  assert.equal(row!.directive!.length, 120);
  assert.equal(row!.blocked!.length, 300);
  assert.equal(row!.source, null);
  assert.equal(row!.sample!.length, 80);
  assert.equal(row!.line, null);
  assert.equal(row!.example_page!.length, 300);
});

test("db: at most 1000 rows; known violations are still counted when full", async () => {
  await reset();
  await sql`
    insert into public.csp_reports (key, directive, blocked)
    select 'filler-' || n, 'img-src', 'https://x' || n
    from generate_series(1, 999) as n`;
  const known = toRecordArgs(violation());
  assert.equal(await record(known), true, "row 1000 fits");
  assert.equal(await record({ ...known, p_directive: "font-src" }), false, "row 1001 dropped");
  assert.equal(await record(known), true, "an existing row still counts");
  const [count] = await sql<{ n: number }[]>`select count(*)::int as n from public.csp_reports`;
  assert.equal(count!.n, 1000);
  const [hit] = await sql<{ hits: number }[]>`
    select hits from public.csp_reports where directive = 'connect-src'`;
  assert.equal(hit!.hits, 2);
});

test("db: rows not seen for 30 days are swept when a new violation arrives", async () => {
  await reset();
  await sql`
    insert into public.csp_reports (key, directive, first_seen, last_seen)
    select 'old-' || n, 'img-src', now() - interval '40 days', now() - interval '31 days'
    from generate_series(1, 1000) as n`;
  await sql`
    insert into public.csp_reports (key, directive, last_seen)
    values ('recent', 'img-src', now() - interval '29 days')`;
  assert.equal(await record(toRecordArgs(violation())), true, "space freed by the sweep");
  const [count] = await sql<{ n: number }[]>`select count(*)::int as n from public.csp_reports`;
  assert.equal(count!.n, 2, "the recent row and the new one");
});

test("privileges: only the service role can record; nobody reads through the API", async () => {
  await reset();
  const args = toRecordArgs(violation());
  for (const role of ["anon", "authenticated"] as const) {
    await rejectsWith(record(args, role), /permission denied/);
  }
  assert.equal(await record(args, "service_role"), true);
  for (const role of ["anon", "authenticated", "service_role"] as const) {
    await rejectsWith(asRole(role, "select * from public.csp_reports"), /permission denied/);
    await rejectsWith(
      asRole(role, "insert into public.csp_reports (key) values ('x')"),
      /permission denied/,
    );
    await rejectsWith(asRole(role, "delete from public.csp_reports"), /permission denied/);
  }
});

// ===========================================================================

async function main() {
  db = await startTestDatabase();
  sql = db.sql;
  let failed = 0;
  try {
    const applied = await db.migrateTo();
    assert.ok(applied.includes(MIGRATION), "CSP reports migration applied");
    for (const entry of tests) {
      try {
        await entry.run();
        console.log(`✓ ${entry.name}`);
      } catch (error) {
        failed += 1;
        console.error(`✗ ${entry.name}`);
        console.error(error);
      }
    }
  } finally {
    await db.stop();
  }
  console.log(`\n${tests.length - failed}/${tests.length} CSP report tests passed`);
  if (failed) process.exit(1);
}

await main();
