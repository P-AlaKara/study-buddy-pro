// Email verification + password reset tests: the pure helpers (tokens, link
// parsing, IP buckets, email config, templates, breach-range parsing, timing,
// redirects) and the database layer (migration backfill, issue/consume/peek
// functions, session revocation, rate limiting, privileges), run against a
// real PostgreSQL 17 with the full migration chain applied (see
// gamification/pg-harness.ts). Run with `npm run test:auth-links`.
import * as assert from "node:assert/strict";
import type postgres from "postgres";
import { startTestDatabase, type TestDatabase } from "./gamification/pg-harness";
import {
  hashToken,
  hashesEqual,
  isWellFormedToken,
  newToken,
} from "../src/server/auth/tokens.server";
import { ipBucket } from "../src/server/auth/request-ip.server";
import { readEmailConfig } from "../src/server/email/config.server";
import {
  accountExistsEmail,
  escapeHtml,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from "../src/server/email/templates.server";
import { rangeContainsSuffix } from "../src/server/auth/breached-password.server";
import { withMinimumDuration } from "../src/server/auth/timing.server";
import { safeRedirectPath } from "../src/features/auth/redirect";
import {
  AUTH_TOKEN_PATTERN,
  newPasswordSchema,
  tokenFromHash,
} from "../src/features/auth/auth-links";

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

const MIGRATION = "20261213120000_email_verification_password_reset.sql";
const ARGON = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$aGFzaGhhc2hoYXNoaGFzaGhhc2hoYXNoaGFzaA";

// ===========================================================================
// Pure helpers
// ===========================================================================

test("tokens: 256-bit base64url, unique, hashed to 64 hex chars", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const token = newToken();
    assert.match(token, AUTH_TOKEN_PATTERN);
    assert.equal(Buffer.from(token, "base64url").length, 32);
    assert.ok(!seen.has(token));
    seen.add(token);
  }
  const token = newToken();
  assert.match(hashToken(token), /^[0-9a-f]{64}$/);
  assert.equal(hashToken(token), hashToken(token));
  assert.notEqual(hashToken(token), hashToken(newToken()));
  assert.equal(isWellFormedToken(token), true);
  assert.equal(isWellFormedToken(`${token}=`), false);
  assert.equal(isWellFormedToken(undefined), false);
  assert.equal(hashesEqual(hashToken(token), hashToken(token)), true);
  assert.equal(hashesEqual(hashToken(token), hashToken(newToken())), false);
  assert.equal(hashesEqual("ab", "abc"), false);
});

test("links: the token is read from the fragment only when well formed", () => {
  const token = newToken();
  assert.equal(tokenFromHash(`#token=${token}`), token);
  assert.equal(tokenFromHash(`token=${token}`), token);
  assert.equal(tokenFromHash(`#other=1&token=${token}`), token);
  assert.equal(tokenFromHash("#token=short"), null);
  assert.equal(tokenFromHash(`#token=${token}x`), null);
  assert.equal(tokenFromHash(""), null);
  assert.equal(tokenFromHash("#token=<script>alert(1)</script>"), null);
});

test("passwords: 8 to 200 characters for a new password", () => {
  assert.equal(newPasswordSchema.safeParse("1234567").success, false);
  assert.equal(newPasswordSchema.safeParse("12345678").success, true);
  assert.equal(newPasswordSchema.safeParse("x".repeat(201)).success, false);
});

test("ip buckets: IPv4 as is, IPv6 cut to its /64, junk is 'unknown'", () => {
  assert.equal(ipBucket("203.0.113.7"), "203.0.113.7");
  assert.equal(ipBucket(" 203.0.113.7 "), "203.0.113.7");
  assert.equal(ipBucket("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(ipBucket("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
  assert.equal(ipBucket("2001:0db8:0001:0002:aaaa::1"), "2001:db8:1:2::/64");
  assert.equal(ipBucket("2001:DB8:1:2::"), "2001:db8:1:2::/64");
  assert.equal(ipBucket("2001:db8::"), "2001:db8:0:0::/64");
  assert.equal(ipBucket("::1"), "0:0:0:0::/64");
  assert.equal(ipBucket("fe80::1%eth0"), "fe80:0:0:0::/64");
  // Two addresses in the same /64 share a bucket; another /64 doesn't.
  assert.equal(ipBucket("2001:db8:1:2::a"), ipBucket("2001:db8:1:2:ffff::b"));
  assert.notEqual(ipBucket("2001:db8:1:2::a"), ipBucket("2001:db8:1:3::a"));
  for (const junk of ["", undefined, null, "not-an-ip", "1:2:3", "1::2::3", "12345::1"]) {
    assert.equal(ipBucket(junk), "unknown", String(junk));
  }
});

test("email config: production needs a key, https and an origin-only APP_URL", () => {
  const prod = { NODE_ENV: "production", RESEND_API_KEY: "re_x" };
  const config = readEmailConfig(prod);
  assert.equal(config.delivery, "resend");
  assert.equal(config.appUrl, "https://jualearn.com");
  assert.equal(config.from, "Jua <noreply@jualearn.com>");
  assert.equal(config.replyTo, null);

  assert.throws(() => readEmailConfig({ NODE_ENV: "production" }), /RESEND_API_KEY/);
  // "log" can't be forced in production: links must never land in logs there.
  assert.equal(readEmailConfig({ ...prod, EMAIL_DELIVERY: "log" }).delivery, "resend");
  assert.throws(() => readEmailConfig({ ...prod, APP_URL: "http://jualearn.com" }), /https/);
  assert.throws(() => readEmailConfig({ ...prod, APP_URL: "https://jualearn.com/app" }), /origin/);
  assert.throws(() => readEmailConfig({ ...prod, APP_URL: "jualearn.com" }), /absolute/);
  assert.equal(
    readEmailConfig({ ...prod, APP_URL: "https://jualearn.com/" }).appUrl,
    "https://jualearn.com",
  );
  assert.throws(
    () => readEmailConfig({ ...prod, EMAIL_FROM: "Jua <a@jualearn.com>\r\nBcc: x@evil.test" }),
    /EMAIL_FROM/,
  );
  assert.throws(() => readEmailConfig({ ...prod, EMAIL_REPLY_TO: "nobody" }), /EMAIL_REPLY_TO/);

  const dev = readEmailConfig({ NODE_ENV: "development" });
  assert.equal(dev.delivery, "log");
  assert.equal(dev.appUrl, "http://localhost:8080");
  assert.equal(readEmailConfig({ RESEND_API_KEY: "re_x" }).delivery, "resend");
  assert.equal(readEmailConfig({ RESEND_API_KEY: "re_x", EMAIL_DELIVERY: "log" }).delivery, "log");
});

test("templates: links appear in both parts; everything is escaped", () => {
  const token = newToken();
  const url = `https://jualearn.com/verify-email#token=${token}`;
  const verify = verificationEmail({ to: "a@b.test", url });
  assert.equal(verify.category, "email_verification");
  assert.match(verify.subject, /Confirm your email/);
  assert.ok(verify.html.includes(`href="${url}"`));
  assert.ok(verify.text.includes(url));
  assert.match(verify.text, /24 hours/);

  const reset = passwordResetEmail({
    to: "a@b.test",
    url: "https://jualearn.com/reset-password#token=x",
  });
  assert.match(reset.text, /30 minutes/);
  assert.match(reset.text, /signs you out on every device/);

  const changed = passwordChangedEmail({
    to: "a@b.test",
    resetUrl: "https://jualearn.com/forgot-password",
  });
  assert.ok(changed.text.includes("https://jualearn.com/forgot-password"));
  assert.ok(!changed.html.includes("token="));

  for (const verified of [true, false]) {
    const exists = accountExistsEmail({
      to: "a@b.test",
      verified,
      signInUrl: "https://jualearn.com/login",
      resetUrl: "https://jualearn.com/forgot-password",
    });
    // Never a link that changes the existing account.
    assert.ok(!exists.html.includes("token="));
    assert.ok(!exists.text.includes("verify-email"));
  }

  const hostile = verificationEmail({
    to: `"><script>alert(1)</script>@x.test`,
    url: `https://x.test/"onmouseover="x`,
  });
  assert.ok(!hostile.html.includes("<script>"));
  assert.ok(!hostile.html.includes(`"onmouseover="`));
  assert.equal(
    escapeHtml(`<a href="x">'&'</a>`),
    "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
  );
});

test("breach check: matches a listed suffix, ignores padding (count 0)", () => {
  const body =
    "0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n00D4F6E8FA6EECAD2A3AA415EEC418D38EC:2\r\nABCDEF0123456789ABCDEF0123456789ABC:0\r\n";
  assert.equal(rangeContainsSuffix(body, "00D4F6E8FA6EECAD2A3AA415EEC418D38EC"), true);
  assert.equal(rangeContainsSuffix(body, "00d4f6e8fa6eecad2a3aa415eec418d38ec"), true);
  assert.equal(rangeContainsSuffix(body, "ABCDEF0123456789ABCDEF0123456789ABC"), false);
  assert.equal(rangeContainsSuffix(body, "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF"), false);
  assert.equal(rangeContainsSuffix("", "00D4F6E8FA6EECAD2A3AA415EEC418D38EC"), false);
});

test("timing: answers no sooner than the floor, failures included", async () => {
  let started = Date.now();
  assert.equal(await withMinimumDuration(120, async () => "ok"), "ok");
  assert.ok(Date.now() - started >= 115);

  started = Date.now();
  await assert.rejects(
    withMinimumDuration(120, async () => {
      throw new Error("boom");
    }),
    /boom/,
  );
  assert.ok(Date.now() - started >= 115);

  started = Date.now();
  await withMinimumDuration(10, () => new Promise((r) => setTimeout(r, 60)));
  assert.ok(Date.now() - started < 200, "a slow body isn't padded further");
});

test("redirects: never back to an account page after sign-in", () => {
  for (const page of [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ]) {
    assert.equal(safeRedirectPath(page), undefined, page);
  }
  assert.equal(safeRedirectPath("/cases"), "/cases");
});

// ===========================================================================
// Database
// ===========================================================================

let db: TestDatabase;
let sql: postgres.Sql;
let counter = 0;
const uid = () => `${Date.now().toString(36)}-${++counter}`;

async function asRole<T = Record<string, unknown>>(
  role: "service_role" | "anon" | "authenticated",
  query: string,
  params: unknown[] = [],
  pool: postgres.Sql = sql,
): Promise<T[]> {
  return pool.begin(async (tx) => {
    await tx.unsafe(`SET LOCAL ROLE ${role}`);
    return (await tx.unsafe(query, params as never[])) as unknown as T[];
  }) as Promise<T[]>;
}
const service = <T = Record<string, unknown>>(q: string, p: unknown[] = [], pool?: postgres.Sql) =>
  asRole<T>("service_role", q, p, pool);

async function rejectsWith(promise: Promise<unknown>, pattern: RegExp) {
  await assert.rejects(promise, (error: Error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

/** An account as signup creates it now: unverified. */
async function newAccount(role: "student" | "coach" = "student") {
  const email = `u${uid()}@test.dev`;
  const [user] = await service<{ id: string }>(
    "insert into public.app_users (email, password_hash, role) values ($1, 'old-hash', $2) returning id",
    [email, role],
  );
  return { id: user!.id, email };
}

async function account(id: string) {
  const [row] = await sql`
    select email, status, password_hash, email_verified_at, password_changed_at
    from public.app_users where id = ${id}`;
  return row!;
}

async function issue(
  userId: string,
  purpose: string,
  options: { ttl?: number; binding?: string | null; pool?: postgres.Sql } = {},
) {
  const token = newToken();
  const [row] = await service<{ to: string | null }>(
    "select public.issue_auth_token($1, $2, $3, $4, $5) as to",
    [userId, purpose, hashToken(token), options.ttl ?? 3600, options.binding ?? null],
    options.pool,
  );
  return { token, to: row!.to };
}

async function consumeVerification(token: string, pool?: postgres.Sql) {
  const [row] = await service<{ r: Record<string, unknown> | null }>(
    "select public.consume_email_verification($1) as r",
    [hashToken(token)],
    pool,
  );
  return row!.r;
}

async function peekReset(token: string) {
  const [row] = await service<{ r: Record<string, unknown> | null }>(
    "select public.peek_password_reset($1) as r",
    [hashToken(token)],
  );
  return row!.r;
}

async function consumeReset(token: string, passwordHash = ARGON, pool?: postgres.Sql) {
  const [row] = await service<{ r: Record<string, unknown> | null }>(
    "select public.consume_password_reset($1, $2) as r",
    [hashToken(token), passwordHash],
    pool,
  );
  return row!.r;
}

async function liveTokens(userId: string) {
  return sql`
    select purpose from public.auth_tokens
    where user_id = ${userId} and consumed_at is null order by purpose`;
}

async function newSession(userId: string) {
  const [row] = await sql`
    insert into public.auth_sessions (user_id, expires_at)
    values (${userId}, now() + interval '30 days') returning id`;
  return row!.id as string;
}

// Created before the migration runs, in prepareBeforeMigration().
let legacyUserId = "";

async function prepareBeforeMigration() {
  const [user] =
    await sql`insert into public.app_users (email, password_hash) values (${`legacy-${uid()}@test.dev`}, 'x') returning id`;
  legacyUserId = user!.id as string;
}

test("migration: accounts that existed before are verified; new ones aren't", async () => {
  assert.ok((await account(legacyUserId)).email_verified_at, "legacy account grandfathered");
  const fresh = await newAccount();
  assert.equal((await account(fresh.id)).email_verified_at, null);
});

test("migration: re-running it never verifies a new account", async () => {
  const fresh = await newAccount();
  // The file has its own BEGIN/COMMIT: run it on a single connection.
  await db
    .pool(1)
    .unsafe(
      (await import("node:fs")).readFileSync(
        new URL(`../supabase/migrations/${MIGRATION}`, import.meta.url),
        "utf8",
      ),
    );
  assert.equal((await account(fresh.id)).email_verified_at, null);
});

test("verify: the link confirms the email once, and returns the binding", async () => {
  const user = await newAccount("coach");
  const binding = hashToken(newToken());
  const { token, to } = await issue(user.id, "email_verification", { binding });
  assert.equal(to, user.email);

  const result = await consumeVerification(token);
  assert.deepEqual(result, {
    user_id: user.id,
    email: user.email,
    role: "coach",
    binding_hash: binding,
  });
  assert.ok((await account(user.id)).email_verified_at);
  assert.equal(await consumeVerification(token), null, "single use");
});

test("verify: a newer link replaces the older one", async () => {
  const user = await newAccount();
  const first = await issue(user.id, "email_verification");
  const second = await issue(user.id, "email_verification");
  assert.equal(await consumeVerification(first.token), null);
  assert.ok(await consumeVerification(second.token));
});

test("verify: no link for a verified, disabled or unknown account", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "email_verification");
  await consumeVerification(token);
  assert.equal((await issue(user.id, "email_verification")).to, null, "already verified");

  const disabled = await newAccount();
  await sql`update public.app_users set status = 'disabled' where id = ${disabled.id}`;
  assert.equal((await issue(disabled.id, "email_verification")).to, null);
  assert.equal((await issue(disabled.id, "password_reset")).to, null);
  assert.equal((await issue("00000000-0000-0000-0000-000000000000", "password_reset")).to, null);
});

test("verify: expired, disabled-since or re-addressed links are refused", async () => {
  const expired = await newAccount();
  const a = await issue(expired.id, "email_verification");
  await sql`update public.auth_tokens set created_at = now() - interval '2 days', expires_at = now() - interval '1 day' where user_id = ${expired.id}`;
  assert.equal(await consumeVerification(a.token), null);
  assert.equal((await account(expired.id)).email_verified_at, null);

  const disabled = await newAccount();
  const b = await issue(disabled.id, "email_verification");
  await sql`update public.app_users set status = 'disabled' where id = ${disabled.id}`;
  assert.equal(await consumeVerification(b.token), null);

  const moved = await newAccount();
  const c = await issue(moved.id, "email_verification");
  await sql`update public.app_users set email = ${`moved-${uid()}@test.dev`} where id = ${moved.id}`;
  assert.equal(await consumeVerification(c.token), null);
  assert.equal((await account(moved.id)).email_verified_at, null);
});

test("verify: a reset link can't verify, and a verification link can't reset", async () => {
  const user = await newAccount();
  const reset = await issue(user.id, "password_reset");
  const verify = await issue(user.id, "email_verification");
  assert.equal(await consumeVerification(reset.token), null);
  assert.equal(await peekReset(verify.token), null);
  assert.equal(await consumeReset(verify.token), null);
  assert.equal((await account(user.id)).password_hash, "old-hash");
});

test("reset: peek shows the address and changes nothing", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "password_reset");
  assert.deepEqual(await peekReset(token), { email: user.email });
  assert.deepEqual(await peekReset(token), { email: user.email });
  assert.equal(await peekReset(newToken()), null);
});

test("reset: sets the password, verifies, revokes every session and other link", async () => {
  const user = await newAccount();
  const sessions = [await newSession(user.id), await newSession(user.id)];
  const other = await newAccount();
  const otherSession = await newSession(other.id);
  await issue(user.id, "email_verification");
  const { token } = await issue(user.id, "password_reset");
  assert.deepEqual(
    (await liveTokens(user.id)).map((r) => r.purpose),
    ["email_verification", "password_reset"],
    "issuing a reset link leaves the verification link alone",
  );

  const result = await consumeReset(token);
  assert.deepEqual(result, {
    user_id: user.id,
    email: user.email,
    role: "student",
    sessions_revoked: 2,
  });
  const after = await account(user.id);
  assert.equal(after.password_hash, ARGON);
  assert.ok(after.password_changed_at);
  assert.ok(after.email_verified_at, "the reset proved the inbox");

  const revoked =
    await sql`select id, revoked_at from public.auth_sessions where id in ${sql([...sessions, otherSession])}`;
  for (const row of revoked) {
    if (row.id === otherSession) assert.equal(row.revoked_at, null, "other accounts untouched");
    else assert.ok(row.revoked_at, "session revoked");
  }
  assert.equal((await liveTokens(user.id)).length, 0);
  assert.equal(await consumeReset(token), null, "single use");
  assert.equal(await peekReset(token), null);
});

test("reset: refuses anything but an Argon2id hash, without using the link", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "password_reset");
  await rejectsWith(consumeReset(token, "plaintext-password"), /auth_password_hash_invalid/);
  await rejectsWith(consumeReset(token, ""), /auth_password_hash_invalid/);
  assert.deepEqual(await peekReset(token), { email: user.email }, "still usable");
});

test("reset: expired links are refused", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "password_reset", { ttl: 60 });
  await sql`update public.auth_tokens set created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' where user_id = ${user.id}`;
  assert.equal(await peekReset(token), null);
  assert.equal(await consumeReset(token), null);
  assert.equal((await account(user.id)).password_hash, "old-hash");
});

test("reset: the same link used twice at once, exactly one wins", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "password_reset");
  const [a, b] = [db.pool(1), db.pool(1)];
  const results = await Promise.all([consumeReset(token, ARGON, a), consumeReset(token, ARGON, b)]);
  assert.equal(results.filter(Boolean).length, 1);
});

test("issue: bad purpose, lifetime, hash or reset binding are refused", async () => {
  const user = await newAccount();
  await rejectsWith(issue(user.id, "magic_login"), /auth_token_invalid/);
  await rejectsWith(issue(user.id, "password_reset", { ttl: 10 }), /auth_token_invalid/);
  await rejectsWith(issue(user.id, "password_reset", { ttl: 30 * 86400 }), /auth_token_invalid/);
  await rejectsWith(
    issue(user.id, "password_reset", { binding: hashToken(newToken()) }),
    /auth_token_invalid/,
  );
  await rejectsWith(
    service("select public.issue_auth_token($1, 'password_reset', 'not-a-hash', 3600, null)", [
      user.id,
    ]),
    /auth_tokens_hash_format/,
  );
});

test("issue: dead links are swept when a new one is issued", async () => {
  const user = await newAccount();
  const { token } = await issue(user.id, "password_reset");
  await consumeReset(token);
  await issue(user.id, "password_reset");
  const [{ n }] =
    (await sql`select count(*)::int as n from public.auth_tokens where user_id = ${user.id}`) as unknown as [
      { n: number },
    ];
  assert.equal(n, 1);
});

test("rate limit: counts per bucket and refuses past the limit", async () => {
  const hit = async (bucket: string, limit = 3, window = 60) => {
    const [row] = await service<{ ok: boolean }>(
      "select public.auth_rate_limit_hit($1, $2, $3) as ok",
      [bucket, limit, window],
    );
    return row!.ok;
  };
  const bucket = `test:${uid()}`;
  assert.deepEqual(
    [await hit(bucket), await hit(bucket), await hit(bucket), await hit(bucket)],
    [true, true, true, false],
  );
  assert.equal(await hit(`test:${uid()}`), true, "other buckets unaffected");
  await rejectsWith(hit(bucket, 0), /auth_rate_limit_invalid/);
  await rejectsWith(hit(bucket, 3, 0), /auth_rate_limit_invalid/);
  await rejectsWith(hit(bucket, 3, 8 * 86400), /auth_rate_limit_invalid/);
});

test("rate limit: simultaneous hits are all counted", async () => {
  const bucket = `race:${uid()}`;
  const pools = Array.from({ length: 6 }, () => db.pool(1));
  const results = await Promise.all(
    pools.map((pool) =>
      service<{ ok: boolean }>(
        "select public.auth_rate_limit_hit($1, 4, 60) as ok",
        [bucket],
        pool,
      ),
    ),
  );
  assert.equal(results.filter(([row]) => row!.ok).length, 4);
});

test("privileges: only the service role calls the functions; nobody reads the tables", async () => {
  const user = await newAccount();
  for (const role of ["anon", "authenticated"] as const) {
    for (const call of [
      "select public.auth_rate_limit_hit('x', 1, 60)",
      `select public.issue_auth_token('${user.id}', 'password_reset', '${"a".repeat(64)}', 3600, null)`,
      `select public.consume_email_verification('${"a".repeat(64)}')`,
      `select public.peek_password_reset('${"a".repeat(64)}')`,
      `select public.consume_password_reset('${"a".repeat(64)}', '${ARGON}')`,
    ]) {
      await rejectsWith(asRole(role, call), /permission denied/);
    }
  }
  for (const role of ["anon", "authenticated", "service_role"] as const) {
    await rejectsWith(asRole(role, "select * from public.auth_tokens"), /permission denied/);
    await rejectsWith(asRole(role, "select * from public.auth_rate_limits"), /permission denied/);
    await rejectsWith(asRole(role, "delete from public.auth_tokens"), /permission denied/);
  }
});

test("deletes: an account's links go with it", async () => {
  const user = await newAccount();
  await issue(user.id, "email_verification");
  await issue(user.id, "password_reset");
  await sql`delete from public.app_users where id = ${user.id}`;
  const rows = await sql`select 1 from public.auth_tokens where user_id = ${user.id}`;
  assert.equal(rows.length, 0);
});

// ===========================================================================

async function main() {
  db = await startTestDatabase();
  sql = db.sql;
  let failed = 0;
  try {
    const previous = db.migrations.filter((name) => name < MIGRATION).at(-1);
    await db.migrateTo(previous);
    await prepareBeforeMigration();
    const applied = await db.migrateTo();
    assert.ok(applied.includes(MIGRATION), "email verification migration applied");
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
  console.log(`\n${tests.length - failed}/${tests.length} auth link tests passed`);
  if (failed) process.exit(1);
}

await main();
