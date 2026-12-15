// Issue report tests: the shared input schema (what the server function
// accepts) and the `issues` table (defaults, checks, updated_at trigger, the
// account link, privileges), run against a real PostgreSQL 17 with the full
// migration chain applied (see gamification/pg-harness.ts). Run with
// `npm run test:issues`.
import * as assert from "node:assert/strict";
import type postgres from "postgres";
import { startTestDatabase, type TestDatabase } from "./gamification/pg-harness";
import { currentPageUrl, issueReportSchema } from "../src/features/issues/issues";

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

const MIGRATION = "20261215120000_issues.sql";

// ===========================================================================
// Input schema
// ===========================================================================

const firstMessage = (input: unknown) => {
  const result = issueReportSchema.safeParse(input);
  assert.equal(result.success, false, "expected the input to be rejected");
  return result.error!.issues[0]!.message;
};

test("schema: accepts a report, trims the description, drops a client status", () => {
  const parsed = issueReportSchema.parse({
    category: "content",
    description: "  The answer to Q3 is wrong.\n",
    page_url: "https://www.jualearn.com/quiz/play?deck=1",
    status: "resolved",
  });
  assert.deepEqual(parsed, {
    category: "content",
    description: "The answer to Q3 is wrong.",
    page_url: "https://www.jualearn.com/quiz/play?deck=1",
  });
});

test("schema: category is required and must be one of the four", () => {
  assert.equal(firstMessage({ description: "x" }), "Choose what kind of issue this is.");
  assert.equal(
    firstMessage({ category: "spam", description: "x" }),
    "Choose what kind of issue this is.",
  );
  for (const category of ["bug", "account", "content", "other"]) {
    assert.ok(issueReportSchema.safeParse({ category, description: "x" }).success, category);
  }
});

test("schema: description is required, not blank, at most 4000 characters", () => {
  assert.equal(firstMessage({ category: "bug" }), "Describe the issue before sending.");
  assert.equal(
    firstMessage({ category: "bug", description: " \n\t " }),
    "Describe the issue before sending.",
  );
  assert.equal(
    firstMessage({ category: "bug", description: "x".repeat(4001) }),
    "Keep the description under 4,000 characters.",
  );
  assert.ok(
    issueReportSchema.safeParse({ category: "bug", description: "x".repeat(4000) }).success,
  );
});

test("schema: page_url is optional and capped at 1000 characters", () => {
  assert.ok(issueReportSchema.safeParse({ category: "bug", description: "x" }).success);
  assert.ok(
    issueReportSchema.safeParse({ category: "bug", description: "x", page_url: null }).success,
  );
  assert.equal(
    issueReportSchema.safeParse({ category: "bug", description: "x", page_url: "u".repeat(1001) })
      .success,
    false,
  );
});

test("page url: keeps origin, path and query; never the fragment", () => {
  const url = new URL("https://www.jualearn.com/reset-password?from=mail#token=secret");
  assert.equal(currentPageUrl(url), "https://www.jualearn.com/reset-password?from=mail");
  const long = new URL(`https://www.jualearn.com/exams?q=${"a".repeat(2000)}`);
  assert.equal(currentPageUrl(long).length, 1000);
});

// ===========================================================================
// Database
// ===========================================================================

let db: TestDatabase;
let sql: postgres.Sql;

type Role = "service_role" | "anon" | "authenticated";

async function asRole<T = Record<string, unknown>>(
  role: Role,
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

async function reset() {
  await sql`delete from public.issues`;
}

async function makeUser(email: string): Promise<string> {
  const [row] = await sql<{ id: string }[]>`
    insert into public.app_users (email, password_hash)
    values (${email}, 'not-a-real-hash')
    returning id`;
  return row!.id;
}

const INSERT = `
  insert into public.issues (user_id, category, description, page_url)
  values ($1, $2, $3, $4)
  returning *`;

interface IssueRow {
  id: string;
  user_id: string | null;
  category: string;
  description: string;
  page_url: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}

const insertAs = (role: Role, params: unknown[]) => asRole<IssueRow>(role, INSERT, params);

test("db: a new report starts open, with both timestamps set", async () => {
  await reset();
  const userId = await makeUser("reporter@example.com");
  const [row] = await insertAs("service_role", [
    userId,
    "bug",
    "The timer froze.",
    "https://www.jualearn.com/osce/hx-01",
  ]);
  assert.equal(row!.status, "open");
  assert.equal(row!.user_id, userId);
  assert.ok(row!.id);
  assert.ok(row!.created_at instanceof Date);
  assert.equal(row!.updated_at.getTime(), row!.created_at.getTime());
});

test("db: a report can be sent signed out (no user)", async () => {
  await reset();
  const [row] = await insertAs("service_role", [null, "account", "I can't sign in.", null]);
  assert.equal(row!.user_id, null);
  assert.equal(row!.page_url, null);
});

test("db: updating a report bumps updated_at", async () => {
  await reset();
  const [row] = await insertAs("service_role", [null, "other", "Something odd.", null]);
  // now() is fixed within a transaction, so update in a later one.
  await sql`select pg_sleep(0.01)`;
  const [updated] = await asRole<IssueRow>(
    "service_role",
    "update public.issues set status = 'in_progress' where id = $1 returning *",
    [row!.id],
  );
  assert.equal(updated!.status, "in_progress");
  assert.ok(updated!.updated_at > row!.updated_at, "updated_at moved forward");
  assert.equal(updated!.created_at.getTime(), row!.created_at.getTime());
});

test("db: category, status, description and page_url are checked", async () => {
  await reset();
  await rejectsWith(insertAs("service_role", [null, "spam", "x", null]), /issues_category_valid/);
  await rejectsWith(
    insertAs("service_role", [null, "bug", " \n ", null]),
    /issues_description_valid/,
  );
  await rejectsWith(
    insertAs("service_role", [null, "bug", "x".repeat(4001), null]),
    /issues_description_valid/,
  );
  await rejectsWith(
    insertAs("service_role", [null, "bug", "x", "u".repeat(1001)]),
    /issues_page_url_length/,
  );
  await rejectsWith(
    sql`insert into public.issues (category, description) values ('bug', null)`,
    /null value in column "description"/,
  );
  await rejectsWith(
    sql`insert into public.issues (description) values ('x')`,
    /null value in column "category"/,
  );
  const [row] = await insertAs("service_role", [null, "bug", "x".repeat(4000), null]);
  await rejectsWith(
    asRole("service_role", "update public.issues set status = 'done' where id = $1", [row!.id]),
    /issues_status_valid/,
  );
  for (const status of ["open", "in_progress", "resolved", "closed"]) {
    await asRole("service_role", "update public.issues set status = $2 where id = $1", [
      row!.id,
      status,
    ]);
  }
});

test("db: user_id must be a real account; deleting the account keeps the report", async () => {
  await reset();
  await rejectsWith(
    insertAs("service_role", ["00000000-0000-4000-8000-000000000000", "bug", "x", null]),
    /issues_user_id_fkey/,
  );
  const userId = await makeUser("leaving@example.com");
  const [row] = await insertAs("service_role", [userId, "bug", "Kept after deletion.", null]);
  await sql`delete from public.app_users where id = ${userId}`;
  const [after] = await sql<IssueRow[]>`select * from public.issues where id = ${row!.id}`;
  assert.ok(after, "the report survives");
  assert.equal(after!.user_id, null);
});

test("privileges: the browser roles can't touch it; the server can't delete", async () => {
  await reset();
  for (const role of ["anon", "authenticated"] as const) {
    await rejectsWith(insertAs(role, [null, "bug", "x", null]), /permission denied/);
    await rejectsWith(asRole(role, "select * from public.issues"), /permission denied/);
    await rejectsWith(
      asRole(role, "update public.issues set status = 'closed'"),
      /permission denied/,
    );
    await rejectsWith(asRole(role, "delete from public.issues"), /permission denied/);
  }
  await insertAs("service_role", [null, "bug", "x", null]);
  const rows = await asRole("service_role", "select id from public.issues");
  assert.equal(rows.length, 1);
  await rejectsWith(asRole("service_role", "delete from public.issues"), /permission denied/);
});

// ===========================================================================

async function main() {
  db = await startTestDatabase();
  sql = db.sql;
  let failed = 0;
  try {
    const applied = await db.migrateTo();
    assert.ok(applied.includes(MIGRATION), "issues migration applied");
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
  console.log(`\n${tests.length - failed}/${tests.length} issue report tests passed`);
  if (failed) process.exit(1);
}

void main();
