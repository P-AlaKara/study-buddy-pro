// Sliding session renewal tests: runs the real loadSession() with a fake
// cookie jar (in place of @tanstack/react-start/server) and a fake
// auth_sessions table (in place of the Supabase admin client), so no database
// or server is needed. Run with `npm run test:session`.
import * as assert from "node:assert/strict";
import { mock } from "bun:test";
import { SignJWT } from "jose";

process.env["AUTH_JWT_SECRET"] = "test-secret-".padEnd(48, "x");
delete process.env["AUTH_SESSION_TTL_DAYS"];
delete process.env["AUTH_SESSION_COOKIE"];

const COOKIE = "jua_session";
const DAY = 86400;
const TTL = 30 * DAY;

// --- Fake cookies -----------------------------------------------------------
type CookieOptions = Record<string, unknown>;
const jar = new Map<string, string>();
let setCookies: { name: string; value: string; options: CookieOptions }[] = [];
let setCookieThrows = false;

mock.module("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => jar.get(name),
  setCookie: (name: string, value: string, options: CookieOptions) => {
    if (setCookieThrows) throw new Error("headers already sent");
    setCookies.push({ name, value, options });
  },
  deleteCookie: (name: string) => void jar.delete(name),
}));

// --- Fake auth_sessions table -------------------------------------------------
interface SessionRow {
  id: string;
  user_id: string;
  expires_at: string;
  revoked_at: string | null;
}
const rows = new Map<string, SessionRow>();
const account = { status: "active", email_verified_at: "2026-12-01T00:00:00Z" };
let updates: { patch: Partial<SessionRow>; filters: [string, string, unknown][] }[] = [];
let failUpdates = false;
/** Simulates sign-out landing between the session read and the renewal write. */
let revokeAfterRead = false;

function table(name: string) {
  assert.equal(name, "auth_sessions", `unexpected table ${name}`);
  let op: "select" | "update" = "select";
  let patch: Partial<SessionRow> = {};
  const filters: [string, string, unknown][] = [];
  const matching = () =>
    [...rows.values()].filter((row) =>
      filters.every(([kind, column, value]) => {
        const actual = row[column as keyof SessionRow];
        return kind === "is" ? actual === value : actual === value;
      }),
    );
  const builder = {
    select: () => builder,
    update: (values: Partial<SessionRow>) => {
      op = "update";
      patch = values;
      return builder;
    },
    eq: (column: string, value: unknown) => (filters.push(["eq", column, value]), builder),
    is: (column: string, value: unknown) => (filters.push(["is", column, value]), builder),
    maybeSingle: async () => {
      const row = matching()[0];
      const data = row ? { ...row, account } : null;
      if (row && revokeAfterRead) row.revoked_at = new Date().toISOString();
      return { data, error: null };
    },
    then: (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => {
      try {
        assert.equal(op, "update");
        updates.push({ patch, filters: [...filters] });
        if (failUpdates) return resolve({ data: null, error: { message: "db down" } });
        const hit = matching();
        for (const row of hit) Object.assign(row, patch);
        resolve({ data: hit.map((row) => ({ id: row.id })), error: null });
      } catch (error) {
        reject(error);
      }
    },
  };
  return builder;
}

mock.module("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: table },
}));

const { loadSession } = await import("../src/server/auth/session.server");
const { verifySessionToken } = await import("../src/server/auth/jwt.server");
const { getAuthConfig } = await import("../src/server/auth/config.server");
const { configureErrorLogging } = await import("../src/lib/errors/log");

let logged: { scope: unknown; level: string }[] = [];
configureErrorLogging({ sink: (entry, level) => logged.push({ scope: entry["scope"], level }) });

// --- Helpers ------------------------------------------------------------------
const nowSec = () => Math.floor(Date.now() / 1000);
const USER = "11111111-1111-4111-8111-111111111111";
const PROFILE = "22222222-2222-4222-8222-222222222222";
const SID = "33333333-3333-4333-8333-333333333333";

/** A session cookie signed `ageSeconds` ago, exactly as signSessionToken would have. */
async function tokenIssued(ageSeconds: number): Promise<string> {
  const iat = nowSec() - ageSeconds;
  return new SignJWT({ sid: SID, pid: PROFILE, rol: "coach" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(USER)
    .setIssuer("jua")
    .setAudience("jua-app")
    .setIssuedAt(iat)
    .setExpirationTime(iat + TTL)
    .sign(getAuthConfig().jwtSecret);
}

function reset(row: Partial<SessionRow> = {}) {
  jar.clear();
  rows.clear();
  setCookies = [];
  updates = [];
  logged = [];
  setCookieThrows = false;
  failUpdates = false;
  revokeAfterRead = false;
  rows.set(SID, {
    id: SID,
    user_id: USER,
    expires_at: new Date(Date.now() + 10 * DAY * 1000).toISOString(),
    revoked_at: null,
    ...row,
  });
}

const expiresInSeconds = () => (Date.parse(rows.get(SID)!.expires_at) - Date.now()) / 1000;
const expected = { userId: USER, profileId: PROFILE, sessionId: SID, role: "coach" };

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

// --- Tests --------------------------------------------------------------------
test("config: renews once a day with the default 30-day lifetime", () => {
  assert.equal(getAuthConfig().sessionTtlSeconds, TTL);
  assert.equal(getAuthConfig().renewAfterSeconds, DAY);
});

test("a cookie less than a day old is left alone", async () => {
  reset();
  jar.set(COOKIE, await tokenIssued(23 * 3600));
  const before = rows.get(SID)!.expires_at;
  assert.deepEqual(await loadSession(), expected);
  assert.equal(updates.length, 0);
  assert.equal(setCookies.length, 0);
  assert.equal(rows.get(SID)!.expires_at, before);
});

test("a day-old cookie renews: row and cookie both get a full 30 days", async () => {
  reset();
  jar.set(COOKIE, await tokenIssued(DAY + 60));
  assert.deepEqual(await loadSession(), expected);

  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0]!.filters, [
    ["eq", "id", SID],
    ["is", "revoked_at", null],
  ]);
  assert.ok(Math.abs(expiresInSeconds() - TTL) < 5, "row expiry pushed to now + 30 days");

  assert.equal(setCookies.length, 1);
  const cookie = setCookies[0]!;
  assert.equal(cookie.name, COOKIE);
  assert.deepEqual(cookie.options, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: TTL,
  });
  const claims = await verifySessionToken(cookie.value);
  assert.ok(claims, "the new cookie verifies");
  assert.equal(claims.userId, USER);
  assert.equal(claims.sessionId, SID);
  assert.equal(claims.profileId, PROFILE);
  assert.equal(claims.role, "coach");
  assert.ok(nowSec() - claims.issuedAt < 5, "new cookie is freshly issued");
});

test("the renewed cookie is not renewed again on the next request", async () => {
  reset();
  jar.set(COOKIE, await tokenIssued(5 * DAY));
  await loadSession();
  assert.equal(setCookies.length, 1);
  jar.set(COOKIE, setCookies[0]!.value);
  setCookies = [];
  updates = [];
  assert.deepEqual(await loadSession(), expected);
  assert.equal(updates.length, 0);
  assert.equal(setCookies.length, 0);
});

test("a cookie 29 days old (one day left) still renews", async () => {
  reset({ expires_at: new Date(Date.now() + DAY * 1000).toISOString() });
  jar.set(COOKIE, await tokenIssued(29 * DAY));
  assert.deepEqual(await loadSession(), expected);
  assert.equal(setCookies.length, 1);
  assert.ok(Math.abs(expiresInSeconds() - TTL) < 5);
});

test("an expired session is rejected and not renewed", async () => {
  reset({ expires_at: new Date(Date.now() - 1000).toISOString() });
  jar.set(COOKIE, await tokenIssued(3 * DAY));
  assert.equal(await loadSession(), null);
  assert.equal(updates.length, 0);
  assert.equal(setCookies.length, 0);
});

test("a revoked session is rejected and not renewed", async () => {
  reset({ revoked_at: new Date().toISOString() });
  jar.set(COOKIE, await tokenIssued(3 * DAY));
  assert.equal(await loadSession(), null);
  assert.equal(updates.length, 0);
  assert.equal(setCookies.length, 0);
});

test("sign-out racing the renewal: no new cookie, expiry untouched", async () => {
  reset();
  revokeAfterRead = true;
  jar.set(COOKIE, await tokenIssued(3 * DAY));
  const before = rows.get(SID)!.expires_at;
  await loadSession();
  assert.equal(updates.length, 1, "renewal was attempted");
  assert.equal(rows.get(SID)!.expires_at, before, "revoked row is not extended");
  assert.equal(setCookies.length, 0, "no fresh cookie for a revoked session");
});

test("a failed database write still lets the request through, without a cookie", async () => {
  reset();
  failUpdates = true;
  jar.set(COOKIE, await tokenIssued(3 * DAY));
  assert.deepEqual(await loadSession(), expected);
  assert.equal(setCookies.length, 0);
  assert.deepEqual(logged, [{ scope: "Auth: session renewal", level: "warn" }]);
});

test("a cookie that can't be sent still lets the request through, and retries next time", async () => {
  reset();
  setCookieThrows = true;
  jar.set(COOKIE, await tokenIssued(3 * DAY));
  assert.deepEqual(await loadSession(), expected);
  assert.deepEqual(logged, [{ scope: "Auth: session renewal", level: "warn" }]);
  // The row was extended but the browser still holds the old cookie, so the
  // next request decides from the cookie's age and renews again.
  setCookieThrows = false;
  updates = [];
  assert.deepEqual(await loadSession(), expected);
  assert.equal(updates.length, 1);
  assert.equal(setCookies.length, 1);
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
  console.log(`\nsession renewal: ${tests.length - failed}/${tests.length} passed`);
  if (failed) process.exit(1);
}

await main();
