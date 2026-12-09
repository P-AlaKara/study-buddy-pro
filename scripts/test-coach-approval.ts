// Coach approval tests: the shared status rules, the staff email allowlist,
// and the database layer (status column, guard trigger, set_coach_status,
// coach_admin_overview, privileges), run against a real PostgreSQL 17 with the
// full migration chain applied (see gamification/pg-harness.ts).
// Run with `npm run test:coach-approval`.
import * as assert from "node:assert/strict";
import type postgres from "postgres";
import { startTestDatabase, type TestDatabase } from "./gamification/pg-harness";
import {
  availableDecisions,
  decisionLabel,
  isCoachListed,
  parseCoachStatus,
} from "../src/features/usmle/coach-status";
import { emailHasPermission, parseEmailAllowlist } from "../src/server/auth/staff-access.server";

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

const MIGRATION = "20261209120000_coach_approval.sql";

// ===========================================================================
// Pure rules
// ===========================================================================

test("status: only approved coaches are listed; unknown values fail closed", () => {
  assert.equal(isCoachListed("approved"), true);
  assert.equal(isCoachListed("pending"), false);
  assert.equal(isCoachListed("suspended"), false);
  assert.equal(isCoachListed(undefined), false);
  assert.equal(parseCoachStatus("approved"), "approved");
  assert.equal(parseCoachStatus("APPROVED"), "pending");
  assert.equal(parseCoachStatus(null), "pending");
});

test("status: admins can make any decision that changes the status", () => {
  assert.deepEqual(availableDecisions("pending"), ["approved", "suspended"]);
  assert.deepEqual(availableDecisions("approved"), ["suspended"]);
  assert.deepEqual(availableDecisions("suspended"), ["approved"]);
  assert.equal(decisionLabel("pending", "approved"), "Approve");
  assert.equal(decisionLabel("suspended", "approved"), "Reinstate");
  assert.equal(decisionLabel("approved", "suspended"), "Suspend");
});

test("allowlist: emails are trimmed, lowercased and blank entries dropped", () => {
  assert.deepEqual(
    [...parseEmailAllowlist(" Admin@Jua.dev , ,second@jua.dev,")],
    ["admin@jua.dev", "second@jua.dev"],
  );
  assert.equal(parseEmailAllowlist(undefined).size, 0);
  assert.equal(parseEmailAllowlist("").size, 0);
});

test("allowlist: each permission reads its own variable; unset grants nobody", () => {
  const saved = { ...process.env };
  try {
    process.env["COACH_ADMIN_EMAILS"] = "boss@jua.dev";
    process.env["CONTENT_CREATOR_EMAILS"] = "writer@jua.dev";
    assert.equal(emailHasPermission(" BOSS@jua.dev ", "manageCoaches"), true);
    assert.equal(emailHasPermission("boss@jua.dev", "manageCases"), false);
    assert.equal(emailHasPermission("writer@jua.dev", "manageCases"), true);
    assert.equal(emailHasPermission("writer@jua.dev", "manageCoaches"), false);
    assert.equal(emailHasPermission(null, "manageCoaches"), false);
    delete process.env["COACH_ADMIN_EMAILS"];
    assert.equal(emailHasPermission("boss@jua.dev", "manageCoaches"), false);
  } finally {
    process.env = saved;
  }
});

// ===========================================================================
// Database
// ===========================================================================

let db: TestDatabase;
let sql: postgres.Sql;
let counter = 0;
const uid = () => `${Date.now().toString(36)}-${++counter}`;

/** Run one statement in its own transaction as a Supabase role, like the server does. */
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

async function newAccount(role: "student" | "coach" = "student") {
  const email = `u${uid()}@test.dev`;
  const [user] =
    await sql`insert into public.app_users (email, password_hash, role) values (${email}, 'x', ${role}) returning id`;
  return { id: user!.id as string, email };
}

/** A coach account as signup creates it (through the service role). */
async function newCoach(name = `Coach ${uid()}`) {
  const account = await newAccount("coach");
  const [coach] = await service<{ id: string; status: string }>(
    "insert into public.coaches (user_id, name, email) values ($1, $2, $3) returning id, status",
    [account.id, name, account.email],
  );
  return { userId: account.id, email: account.email, id: coach!.id, status: coach!.status };
}

async function newStudent() {
  const account = await newAccount("student");
  const [student] =
    await sql`insert into public.students (user_id, name, email) values (${account.id}, ${`Student ${uid()}`}, ${account.email}) returning id`;
  return student!.id as string;
}

type Change = {
  status: string;
  status_changed_at: string;
  status_changed_by: string | null;
  status_note: string;
};

async function setStatus(
  coachId: string,
  expected: string | null,
  status: string | null,
  actorId: string | null,
  note = "",
  pool?: postgres.Sql,
): Promise<Change> {
  const [row] = await service<{ r: Change }>(
    "select public.set_coach_status($1, $2, $3, $4, $5) as r",
    [coachId, expected, status, actorId, note],
    pool,
  );
  return row!.r;
}

async function rejectsWith(promise: Promise<unknown>, pattern: RegExp) {
  await assert.rejects(promise, (error: Error) => {
    assert.match(error.message, pattern);
    return true;
  });
}

async function statusOf(coachId: string): Promise<string> {
  const [row] = await sql`select status from public.coaches where id = ${coachId}`;
  return row!.status as string;
}

async function eventsOf(coachId: string) {
  return sql`
    select from_status, to_status, actor_user_id, actor_email, note
    from public.coach_status_events where coach_id = ${coachId} order by created_at, id`;
}

// Created before the migration runs, in prepareBeforeMigration().
let legacyCoachId = "";

async function prepareBeforeMigration() {
  const account = await newAccount("coach");
  const [coach] =
    await sql`insert into public.coaches (user_id, name, email) values (${account.id}, 'Legacy Coach', ${account.email}) returning id`;
  legacyCoachId = coach!.id as string;
}

test("migration: coaches that existed before are approved, with an audit event", async () => {
  assert.equal(await statusOf(legacyCoachId), "approved");
  const events = await eventsOf(legacyCoachId);
  assert.equal(events.length, 1);
  assert.equal(events[0]!.from_status, null);
  assert.equal(events[0]!.to_status, "approved");
  assert.equal(events[0]!.actor_user_id, null);
  assert.match(events[0]!.note as string, /before approval was required/);
});

test("signup: a new coach starts pending and can still edit their profile", async () => {
  const coach = await newCoach();
  assert.equal(coach.status, "pending");
  await service("update public.coaches set headline = 'Step 1 tutor' where id = $1", [coach.id]);
  const [row] = await sql`select headline, status from public.coaches where id = ${coach.id}`;
  assert.equal(row!.headline, "Step 1 tutor");
  assert.equal(row!.status, "pending");
});

test("guard: a coach can't be created approved or have its status written directly", async () => {
  const account = await newAccount("coach");
  await rejectsWith(
    service(
      "insert into public.coaches (user_id, name, email, status) values ($1, 'Eager', $2, 'approved')",
      [account.id, account.email],
    ),
    /starts pending/,
  );
  const coach = await newCoach();
  await rejectsWith(
    service("update public.coaches set status = 'approved' where id = $1", [coach.id]),
    /managed by set_coach_status/,
  );
  // Not even the migration role gets around it without the function.
  await rejectsWith(
    sql`update public.coaches set status = 'approved' where id = ${coach.id}`,
    /managed by set_coach_status/,
  );
  assert.equal(await statusOf(coach.id), "pending");
});

test("approve: records who decided, when, and the trimmed note", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  const change = await setStatus(coach.id, "pending", "approved", admin.id, "  Checked licence  ");
  assert.equal(change.status, "approved");
  assert.equal(change.status_changed_by, admin.email);
  assert.equal(change.status_note, "Checked licence");
  assert.ok(change.status_changed_at);
  assert.equal(await statusOf(coach.id), "approved");
  const events = await eventsOf(coach.id);
  assert.equal(events.length, 1);
  assert.deepEqual(
    { ...events[0] },
    {
      from_status: "pending",
      to_status: "approved",
      actor_user_id: admin.id,
      actor_email: admin.email,
      note: "Checked licence",
    },
  );
});

test("suspend and reinstate: every move is kept in order", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  await setStatus(coach.id, "pending", "approved", admin.id);
  await setStatus(coach.id, "approved", "suspended", admin.id, "Complaint");
  await setStatus(coach.id, "suspended", "approved", admin.id);
  assert.equal(await statusOf(coach.id), "approved");
  const moves = (await eventsOf(coach.id)).map((e) => `${e.from_status}->${e.to_status}`);
  assert.deepEqual(moves, ["pending->approved", "approved->suspended", "suspended->approved"]);
});

test("pending coaches can be suspended without being approved", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  await setStatus(coach.id, "pending", "suspended", admin.id);
  assert.equal(await statusOf(coach.id), "suspended");
});

test("conflict: a decision based on a stale status changes nothing", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  await setStatus(coach.id, "pending", "approved", admin.id);
  await rejectsWith(setStatus(coach.id, "pending", "suspended", admin.id), /coach_status_conflict/);
  assert.equal(await statusOf(coach.id), "approved");
  assert.equal((await eventsOf(coach.id)).length, 1);
});

test("conflict: two admins deciding at once, exactly one wins", async () => {
  const [first, second] = [await newAccount(), await newAccount()];
  const coach = await newCoach();
  const poolA = db.pool(1);
  const poolB = db.pool(1);
  const results = await Promise.allSettled([
    setStatus(coach.id, "pending", "approved", first.id, "", poolA),
    setStatus(coach.id, "pending", "suspended", second.id, "", poolB),
  ]);
  const won = results.filter((r) => r.status === "fulfilled");
  const lost = results.filter((r) => r.status === "rejected");
  assert.equal(won.length, 1);
  assert.equal(lost.length, 1);
  assert.match(String((lost[0] as PromiseRejectedResult).reason?.message), /coach_status_conflict/);
  assert.equal((await eventsOf(coach.id)).length, 1);
});

test("invalid: unchanged status, 'pending' as a target, no actor or unknown actor", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  await setStatus(coach.id, "pending", "approved", admin.id);
  await rejectsWith(setStatus(coach.id, "approved", "approved", admin.id), /coach_status_invalid/);
  await rejectsWith(setStatus(coach.id, "approved", "pending", admin.id), /coach_status_invalid/);
  await rejectsWith(setStatus(coach.id, "approved", "suspended", null), /coach_status_invalid/);
  await rejectsWith(
    setStatus(coach.id, "approved", "suspended", "00000000-0000-0000-0000-000000000000"),
    /coach_status_invalid/,
  );
  assert.equal(await statusOf(coach.id), "approved");
});

test("self: an admin can't decide on their own coach profile", async () => {
  const coach = await newCoach();
  await rejectsWith(setStatus(coach.id, "pending", "approved", coach.userId), /coach_status_self/);
  assert.equal(await statusOf(coach.id), "pending");
});

test("not found: an unknown coach id", async () => {
  const admin = await newAccount();
  await rejectsWith(
    setStatus("00000000-0000-0000-0000-000000000000", "pending", "approved", admin.id),
    /coach_not_found/,
  );
});

test("overview: counts classes, distinct students, reviews and the latest decision", async () => {
  const admin = await newAccount();
  const coach = await newCoach("Overview Coach");
  await setStatus(coach.id, "pending", "approved", admin.id, "Looks good");
  const [open] =
    await sql`insert into public.coach_classes (coach_id, title, is_open) values (${coach.id}, 'Cardio', true) returning id`;
  const [closed] =
    await sql`insert into public.coach_classes (coach_id, title, is_open) values (${coach.id}, 'Renal', false) returning id`;
  const [s1, s2] = [await newStudent(), await newStudent()];
  // s1 is in both classes: counted once.
  await sql`insert into public.class_enrollments (class_id, student_id) values (${open!.id}, ${s1}), (${closed!.id}, ${s1}), (${open!.id}, ${s2})`;
  await sql`insert into public.coach_reviews (coach_id, student_id, rating) values (${coach.id}, ${s1}, 5), (${coach.id}, ${s2}, 4)`;

  const pending = await newCoach("Waiting Coach");
  const rows = await service<Record<string, unknown>>(
    "select * from public.coach_admin_overview()",
  );
  const mine = rows.find((r) => r.id === coach.id)!;
  assert.equal(mine.status, "approved");
  assert.equal(mine.classes, 2);
  assert.equal(mine.open_classes, 1);
  assert.equal(mine.students, 2);
  assert.equal(mine.reviews, 2);
  assert.equal(Number(mine.rating), 4.5);
  assert.equal(mine.status_changed_by, admin.email);
  assert.equal(mine.status_note, "Looks good");

  const waiting = rows.find((r) => r.id === pending.id)!;
  assert.equal(waiting.status, "pending");
  assert.equal(waiting.status_changed_by, null);
  assert.equal(waiting.status_note, "");
  assert.equal(waiting.classes, 0);
  assert.equal(Number(waiting.rating), 0);
  assert.equal(
    new Date(waiting.status_changed_at as string).getTime(),
    new Date(waiting.created_at as string).getTime(),
  );
});

test("privileges: only the service role can call the functions; the trail is read-only", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  for (const role of ["anon", "authenticated"] as const) {
    await rejectsWith(
      asRole(role, "select public.set_coach_status($1, 'pending', 'approved', $2, '')", [
        coach.id,
        admin.id,
      ]),
      /permission denied/,
    );
    await rejectsWith(
      asRole(role, "select * from public.coach_admin_overview()"),
      /permission denied/,
    );
    await rejectsWith(
      asRole(role, "select * from public.coach_status_events"),
      /permission denied/,
    );
  }
  await setStatus(coach.id, "pending", "approved", admin.id);
  assert.equal(
    (await service("select * from public.coach_status_events where coach_id = $1", [coach.id]))
      .length,
    1,
  );
  await rejectsWith(
    service(
      "insert into public.coach_status_events (coach_id, to_status) values ($1, 'suspended')",
      [coach.id],
    ),
    /permission denied/,
  );
  await rejectsWith(
    service("update public.coach_status_events set note = 'edited' where coach_id = $1", [
      coach.id,
    ]),
    /permission denied/,
  );
  await rejectsWith(
    service("delete from public.coach_status_events where coach_id = $1", [coach.id]),
    /permission denied/,
  );
});

test("deletes: the trail outlives the admin account and goes with the coach", async () => {
  const admin = await newAccount();
  const coach = await newCoach();
  await setStatus(coach.id, "pending", "approved", admin.id);
  await service("delete from public.app_users where id = $1", [admin.id]);
  const [event] = await eventsOf(coach.id);
  assert.equal(event!.actor_user_id, null);
  assert.equal(event!.actor_email, admin.email);

  await service("delete from public.app_users where id = $1", [coach.userId]);
  assert.equal((await eventsOf(coach.id)).length, 0);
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
    assert.ok(applied.includes(MIGRATION), "coach approval migration applied");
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
  console.log(`\n${tests.length - failed}/${tests.length} coach approval tests passed`);
  if (failed) process.exit(1);
}

await main();
