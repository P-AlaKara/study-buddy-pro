// Gamification tests: the pure server checks (case and lab completion,
// reward parsing, level progress) and the database layer, run against a real
// PostgreSQL 17 with the full migration chain applied (see
// gamification/pg-harness.ts). Run with `npm run test:gamification`.
import * as assert from "node:assert/strict";
import type postgres from "postgres";
import { startTestDatabase, type TestDatabase } from "./gamification/pg-harness";
import {
  isNewsworthy,
  levelProgress,
  parseReward,
  parseSummary,
  rewardHeadline,
} from "../src/features/gamification/reward";
import { verifyCaseCompletion } from "../src/features/case-challenge/completion";
import {
  addToDifferential,
  applyAction,
  beginCase,
  commitCase,
  createInitialState,
  openCommit,
  type GameState,
} from "../src/features/case-challenge/engine";
import { theLongFlight } from "../src/features/case-challenge/cases/index";
import { verifiedCompletedModules } from "../src/features/anatomy-lab/pathways/progress/completion";
import { findPathway } from "../src/features/anatomy-lab/pathways/content/catalogue";
import {
  requiredSteps,
  type PathwayProgress,
} from "../src/features/anatomy-lab/pathways/progress/model";
import {
  isAuthoredModule,
  STAGES,
  type ModuleDef,
  type PathwayDef,
} from "../src/features/anatomy-lab/pathways/schema";

type Test = { name: string; run: () => Promise<void> | void };
const tests: Test[] = [];
const test = (name: string, run: Test["run"]) => tests.push({ name, run });

// ===========================================================================
// Pure checks
// ===========================================================================

function playedLongFlight(): GameState {
  let state = beginCase(createInitialState(theLongFlight), theLongFlight);
  for (const actionId of ["give_oxygen", "start_monitoring", "ask_travel", "order_doppler"]) {
    state = applyAction(state, theLongFlight, actionId);
  }
  state = addToDifferential(state, theLongFlight, "pulmonary_embolism", 90);
  return commitCase(openCommit(state, theLongFlight), theLongFlight, {
    diagnosisId: "pulmonary_embolism",
    treatmentIds: ["start_anticoagulation"],
  });
}

test("case: a real play-through to the debrief is a verified completion", () => {
  const game = playedLongFlight();
  assert.equal(game.outcome, "diagnosed");
  assert.deepEqual(verifyCaseCompletion(game, theLongFlight), { ok: true });
});

test("case: a missed diagnosis still completes the case", () => {
  let state = beginCase(createInitialState(theLongFlight), theLongFlight);
  state = applyAction(state, theLongFlight, "ask_travel");
  state = addToDifferential(state, theLongFlight, "panic_attack");
  state = commitCase(openCommit(state, theLongFlight), theLongFlight, {
    diagnosisId: "panic_attack",
    treatmentIds: [],
  });
  assert.equal(state.outcome, "missed");
  assert.deepEqual(verifyCaseCompletion(state, theLongFlight), { ok: true });
});

test("case: unfinished, empty, tampered or foreign encounters are rejected", () => {
  const game = playedLongFlight();
  const reason = (value: unknown) => {
    const check = verifyCaseCompletion(value, theLongFlight);
    return check.ok ? "ok" : check.reason;
  };
  const started = beginCase(createInitialState(theLongFlight), theLongFlight);
  assert.equal(reason(started), "not_finished");
  // Committed without taking a single clinical action.
  const blind = commitCase(openCommit(started, theLongFlight), theLongFlight, {
    diagnosisId: "pulmonary_embolism",
    treatmentIds: [],
  });
  assert.equal(reason(blind), "no_clinical_actions");
  // A forged "diagnosed" outcome with the wrong diagnosis.
  assert.equal(reason({ ...game, committedDiagnosisId: "panic_attack" }), "outcome_mismatch");
  // Actions that do not exist in this case.
  assert.equal(
    reason({
      ...game,
      completedActions: [
        ...game.completedActions,
        { ...game.completedActions[0]!, actionId: "fake" },
      ],
    }),
    "does_not_fit_case",
  );
  assert.equal(reason({ ...game, timeline: [] }), "never_started");
  assert.equal(
    reason({ ...game, caseId: "00000000-0000-4000-8000-000000000000" }),
    "not_an_encounter_for_this_case",
  );
  assert.equal(reason({ ...game, status: "active" }), "not_finished");
  assert.equal(reason(null), "not_an_encounter_for_this_case");
});

function lowerLimb(): PathwayDef {
  const pathway = findPathway("lower-limb");
  assert.ok(pathway, "lower-limb pathway exists");
  return pathway;
}

function completedModule(module: ModuleDef, at: string, resetAt?: string) {
  const completedSteps: Record<string, string> = {};
  for (const stage of STAGES)
    for (const id of requiredSteps(module, stage)) completedSteps[id] = at;
  return {
    moduleId: module.id,
    contentVersion: module.version,
    completedSteps,
    completedStages: Object.fromEntries(STAGES.map((stage) => [stage, at])),
    completedAt: at,
    ...(resetAt ? { resetAt } : {}),
  };
}

test("lab: only published modules with every required step done qualify", () => {
  const pathway = lowerLimb();
  const [first, second, third] = pathway.modules.filter(isAuthoredModule);
  assert.ok(first && second && third);
  const missingStep = completedModule(second, "2026-12-01T10:00:00Z");
  const dropped = Object.keys(missingStep.completedSteps)[0]!;
  delete missingStep.completedSteps[dropped];
  const progress: PathwayProgress = {
    pathwayId: pathway.id,
    contentVersion: "1.0.0",
    updatedAt: "2026-12-01T10:00:00Z",
    modules: {
      [first.id]: completedModule(first, "2026-12-01T10:00:00Z"),
      [second.id]: missingStep,
      // Completed before its last reset: no longer counts.
      [third.id]: completedModule(third, "2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z"),
    },
  };
  assert.deepEqual(verifiedCompletedModules(pathway, progress), [first.id]);
  // A draft module never qualifies, even when complete.
  const drafted: PathwayDef = {
    ...pathway,
    modules: pathway.modules.map((m) => (m === first ? { ...first, status: "draft" as const } : m)),
  };
  assert.deepEqual(verifiedCompletedModules(drafted, progress), []);
  // Opening a module (position only, no completions) never qualifies.
  const opened: PathwayProgress = {
    ...progress,
    modules: {
      [first.id]: {
        moduleId: first.id,
        contentVersion: first.version,
        completedSteps: {},
        completedStages: {},
        position: { stage: "discover", stepId: "x", at: "2026-12-01T10:00:00Z" },
      },
    },
  };
  assert.deepEqual(verifiedCompletedModules(pathway, opened), []);
});

test("reward parsing accepts award results and rejects anything else", () => {
  const reward = parseReward({
    recorded: true,
    duplicate: false,
    activity: "case",
    xp_awarded: 100,
    award_kind: "first",
    total_xp: 340,
    level: 2,
    leveled_up: true,
    current_streak: 3,
    longest_streak: 4,
    new_badges: [{ code: "case_starter", name: "Case Starter", description: "d", icon: "🩺" }, 7],
  });
  assert.ok(reward);
  assert.equal(reward.xpAwarded, 100);
  assert.equal(reward.leveledUp, true);
  assert.equal(reward.newBadges.length, 1);
  assert.equal(rewardHeadline(reward), "+100 XP · Case complete");
  assert.equal(isNewsworthy(reward), true);
  assert.equal(isNewsworthy({ ...reward, duplicate: true }), false);
  assert.equal(isNewsworthy({ ...reward, xpAwarded: 0, newBadges: [] }), false);
  assert.equal(parseReward(null), null);
  assert.equal(parseReward({ activity: "quiz", recorded: true }), null);
  assert.equal(parseReward([1, 2]), null);
  assert.equal(parseSummary({ xp: 1 }), null);
});

test("level progress follows the server's bounds and stops at the top level", () => {
  assert.deepEqual(levelProgress({ xp: 0, level: 1, levelMinXp: 0, nextLevelMinXp: 250 }), {
    current: 0,
    needed: 250,
    percent: 0,
    atMax: false,
    toNext: 250,
  });
  const mid = levelProgress({ xp: 1000, level: 3, levelMinXp: 750, nextLevelMinXp: 1500 });
  assert.equal(mid.current, 250);
  assert.equal(mid.needed, 750);
  assert.equal(mid.toNext, 500);
  const top = levelProgress({ xp: 4200, level: 5, levelMinXp: 3000, nextLevelMinXp: null });
  assert.equal(top.atMax, true);
  assert.equal(top.percent, 100);
});

// ===========================================================================
// Database
// ===========================================================================

let db: TestDatabase;
let sql: postgres.Sql;
let counter = 0;
const uid = () => `${Date.now().toString(36)}-${++counter}`;

/** Run one function call as the backend (service_role), like the server does. */
async function asRole<T = Record<string, unknown>>(
  role: "service_role" | "anon" | "authenticated",
  query: string,
  params: unknown[] = [],
  pool: postgres.Sql = sql,
): Promise<T> {
  return pool.begin(async (tx) => {
    await tx.unsafe(`SET LOCAL ROLE ${role}`);
    const rows = await tx.unsafe(query, params as never[]);
    return (rows[0] as { r: T } | undefined)?.r as T;
  }) as Promise<T>;
}
const service = <T = Record<string, unknown>>(q: string, p: unknown[] = [], pool?: postgres.Sql) =>
  asRole<T>("service_role", q, p, pool);

type Award = {
  recorded: boolean;
  duplicate: boolean;
  reason?: string;
  xp_awarded: number;
  award_kind: string | null;
  total_xp: number;
  level: number;
  leveled_up: boolean;
  current_streak: number;
  longest_streak: number;
  study_day: string;
  completion_id: string;
  new_badges: { code: string }[];
};

const award = {
  osce: (student: string, attempt: string, pool?: postgres.Sql) =>
    service<Award>(
      "select public.gamification_award_osce_attempt($1, $2) as r",
      [student, attempt],
      pool,
    ),
  exam: (student: string, attempt: string, pool?: postgres.Sql) =>
    service<Award>(
      "select public.gamification_award_exam_attempt($1, $2) as r",
      [student, attempt],
      pool,
    ),
  card: (student: string, card: string, pool?: postgres.Sql) =>
    service<Award>(
      "select public.gamification_award_flashcard_review($1, $2) as r",
      [student, card],
      pool,
    ),
  lab: (student: string, pathway: string, modules: string[], pool?: postgres.Sql) =>
    service<Award>(
      "select public.gamification_award_lab_modules($1, $2, $3::text[]) as r",
      [student, pathway, modules],
      pool,
    ),
  caseSave: (
    student: string,
    caseId: string,
    game: unknown,
    verified = true,
    pool?: postgres.Sql,
  ) =>
    service<{ completions: number; award: Award | null }>(
      "select public.save_case_encounter($1, $2, $3, $4, $5) as r",
      [student, caseId, sql.json(game as postgres.JSONValue), "", verified],
      pool,
    ),
};

async function setClock(iso: string | null) {
  await sql`update public.test_clock set t = ${iso}`;
}

async function newStudent(timezone: string | null = "UTC") {
  const n = uid();
  const [user] =
    await sql`insert into public.app_users (email, password_hash) values (${`s${n}@test.dev`}, 'x') returning id`;
  const [student] =
    await sql`insert into public.students (user_id, name, email) values (${user!.id}, ${`Student ${n}`}, ${`s${n}@test.dev`}) returning id`;
  if (timezone)
    await service("select public.gamification_set_timezone($1, $2) as r", [student!.id, timezone]);
  return { userId: user!.id as string, id: student!.id as string };
}

async function osceAttempt(userId: string, stationId: string, at: string, marks = 6) {
  const [row] = await sql`
    insert into public.osce_station_attempts (user_id, client_attempt_id, station_id, station_type, session_mode,
      interaction_format, assisted, marks_awarded, marks_available, percent, evaluation, verification, completed_at)
    values (${userId}, gen_random_uuid(), ${stationId}, 'history_taking', 'practice', 'guided', false,
      ${marks}, 20, ${Math.round((marks / 20) * 100)}, '{}'::jsonb, 'server_recomputed', ${at})
    returning id`;
  return row!.id as string;
}

async function newExam(studentId: string, questions = 4) {
  const [exam] =
    await sql`insert into public.exams (student_id, title, status, question_count) values (${studentId}, 'Exam', 'ready', ${questions}) returning id`;
  const ids: string[] = [];
  for (let i = 0; i < questions; i += 1) {
    const [q] =
      await sql`insert into public.exam_questions (exam_id, type, question_text, options, correct_option, position) values (${exam!.id}, 'mcq', ${`Q${i}`}, '[]'::jsonb, 'A', ${i}) returning id`;
    ids.push(q!.id as string);
  }
  const [attempt] =
    await sql`insert into public.exam_attempts (exam_id, student_id) values (${exam!.id}, ${studentId}) returning id`;
  return { examId: exam!.id as string, attemptId: attempt!.id as string, questionIds: ids };
}

async function answer(attemptId: string, questionIds: string[], count: number) {
  for (const questionId of questionIds.slice(0, count)) {
    await sql`insert into public.exam_answers (attempt_id, question_id, selected_option) values (${attemptId}, ${questionId}, 'A') on conflict (attempt_id, question_id) do nothing`;
  }
}

async function submitExam(attemptId: string, at: string) {
  await sql`update public.exam_attempts set status = 'submitted', submitted_at = ${at} where id = ${attemptId}`;
}

async function retakeExam(attemptId: string) {
  await sql`delete from public.exam_answers where attempt_id = ${attemptId}`;
  await sql`update public.exam_attempts set status = 'in_progress', submitted_at = null, run_number = run_number + 1 where id = ${attemptId}`;
}

async function newDeck(official = true, owner: string | null = null) {
  const [deck] =
    await sql`insert into public.flashcard_decks (title, is_official, owner_student_id) values ('Deck', ${official}, ${owner}) returning id`;
  return deck!.id as string;
}

async function newCards(deckId: string, count: number) {
  const ids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const [card] =
      await sql`insert into public.flashcards (deck_id, type, front, back, position) values (${deckId}, 'basic', ${`F${i}`}, 'B', ${i}) returning id`;
    ids.push(card!.id as string);
  }
  return ids;
}

async function review(studentId: string, cardId: string, at: string) {
  await sql`
    insert into public.flashcard_reviews (student_id, flashcard_id, ease_factor, interval_days, repetitions, due_date, last_reviewed_at, last_rating)
    values (${studentId}, ${cardId}, 2.5, 1, 1, ${at}, ${at}, 'good')
    on conflict (student_id, flashcard_id) do update set last_reviewed_at = excluded.last_reviewed_at, last_rating = excluded.last_rating`;
}

async function newCase() {
  const id = crypto.randomUUID();
  await sql`insert into public.clinical_cases (id, slug, published) values (${id}, ${`case_${id.slice(0, 8)}`}, '{}'::jsonb)`;
  return id;
}

const gameAt = (caseId: string, phase: string, sequence: number) => ({
  version: 1,
  caseId,
  phase,
  status: phase === "debrief" ? "complete" : "active",
  outcome: phase === "debrief" ? "diagnosed" : null,
  sequence,
  completedActions: [{ actionId: "a" }],
  discoveredEvidence: [],
  harmfulActionIds: [],
  committedTreatmentIds: [],
  differential: [],
  appliedDeteriorationRuleIds: [],
});

/** Play a case to the debrief once (start, then the save that enters the debrief). */
async function completeCase(student: string, caseId: string, verified = true) {
  await award.caseSave(student, caseId, gameAt(caseId, "investigate", 5), verified);
  return (await award.caseSave(student, caseId, gameAt(caseId, "debrief", 9), verified)).award;
}

async function labProgress(
  userId: string,
  pathway: string,
  modules: Record<string, { completedAt?: string; resetAt?: string }>,
) {
  const progress = {
    pathwayId: pathway,
    contentVersion: "1.0.0",
    updatedAt: "2026-01-01T00:00:00Z",
    modules: Object.fromEntries(
      Object.entries(modules).map(([id, m]) => [
        id,
        { moduleId: id, contentVersion: "1.0.0", completedSteps: {}, completedStages: {}, ...m },
      ]),
    ),
  };
  await sql`
    insert into public.anatomy_pathway_progress (user_id, pathway_id, content_version, progress)
    values (${userId}, ${pathway}, '1.0.0', ${sql.json(progress)})
    on conflict (user_id, pathway_id) do update set progress = excluded.progress`;
}

async function student(id: string) {
  const [row] =
    await sql`select xp, level, streak_days, longest_streak, streak_last_day::text as last_day from public.students where id = ${id}`;
  return row as {
    xp: number;
    level: number;
    streak_days: number;
    longest_streak: number;
    last_day: string | null;
  };
}
const summary = (id: string) =>
  service<Record<string, unknown>>("select public.gamification_summary($1) as r", [id]);
const badges = async (id: string) =>
  (
    await sql`select a.code from public.student_achievements sa join public.achievements a on a.id = sa.achievement_id where sa.student_id = ${id} order by a.sort_order`
  ).map((r) => r.code as string);
const count = async (query: postgres.PendingQuery<postgres.Row[]>) => Number((await query)[0]!.n);

async function rejects(promise: Promise<unknown>, pattern: RegExp) {
  await assert.rejects(promise, (error: Error) => pattern.test(error.message));
}

// --- Before the gamification migration ---------------------------------------

const legacy: { flashcardError?: string } = {};
const backfillFixture: { student?: string; user?: string } = {};

async function prepareBeforeMigration() {
  // The legacy XP triggers made every flashcard review write fail.
  const s = await newStudent(null);
  const deck = await newDeck();
  const [card] = await newCards(deck, 1);
  try {
    await review(s.id, card!, "2026-11-20T08:00:00Z");
  } catch (error) {
    legacy.flashcardError = (error as Error).message;
  }

  // Historical activity for the backfill. Flashcard rows existed before the
  // break, so the legacy trigger is switched off just to write one.
  const b = await newStudent(null);
  backfillFixture.student = b.id;
  backfillFixture.user = b.userId;
  await osceAttempt(b.userId, "osce_hx_002", "2026-11-22T10:00:00Z", 6);
  await osceAttempt(b.userId, "osce_hx_001", "2026-11-24T10:00:00Z", 0); // no marks: not credited
  const exam = await newExam(b.id, 2);
  await answer(exam.attemptId, exam.questionIds, 2);
  await submitExam(exam.attemptId, "2026-11-08T19:00:00Z");
  const pending = await newExam(b.id, 2); // in progress: not credited
  await answer(pending.attemptId, pending.questionIds, 2);
  await sql`alter table public.flashcard_reviews disable trigger flashcard_review_xp`;
  await review(b.id, card!, "2026-11-23T08:00:00Z");
  await sql`alter table public.flashcard_reviews enable trigger flashcard_review_xp`;
  const caseId = await newCase();
  await sql`insert into public.case_encounters (student_id, case_id, phase, game, completions, updated_at)
    values (${b.id}, ${caseId}, 'debrief', ${sql.json(gameAt(caseId, "debrief", 9))}, 1, '2026-11-23T09:00:00Z')`;
  const unfinished = await newCase();
  await sql`insert into public.case_encounters (student_id, case_id, phase, game, completions, updated_at)
    values (${b.id}, ${unfinished}, 'investigate', ${sql.json(gameAt(unfinished, "investigate", 4))}, 0, '2026-11-23T09:30:00Z')`;
}

test("before this migration, saving a flashcard review failed (legacy trigger chain)", () => {
  assert.match(legacy.flashcardError ?? "no error", /group_messages/);
});

test("after it, flashcard reviews save again (as the backend role)", async () => {
  const s = await newStudent();
  const [card] = await newCards(await newDeck(), 1);
  await sql.begin(async (tx) => {
    await tx`set local role service_role`;
    await tx`insert into public.flashcard_reviews (student_id, flashcard_id, ease_factor, interval_days, repetitions, due_date, last_reviewed_at, last_rating)
      values (${s.id}, ${card!}, 2.5, 1, 1, now(), now(), 'good')`;
  });
});

// --- Backfill -------------------------------------------------------------------

test("backfill credits provable history at its own dates, and only once", async () => {
  const id = backfillFixture.student!;
  const rows =
    await sql`select activity_type, activity_id, study_day::text as day, backfilled from public.learning_completions where student_id = ${id} order by completed_at`;
  assert.deepEqual(
    rows.map((r) => [r.activity_type, r.day, r.backfilled]),
    [
      ["exam", "2026-11-08", true],
      ["osce", "2026-11-22", true],
      ["flashcard", "2026-11-23", true],
      ["case", "2026-11-23", true],
    ],
  );
  const s = await student(id);
  assert.equal(s.xp, 60 + 80 + 3 + 100);
  assert.equal(s.level, 1);
  assert.equal(s.longest_streak, 2); // 22nd and 23rd
  assert.deepEqual(await badges(id), ["case_starter", "at_the_bedside", "all_rounder"]);
  assert.equal(
    await count(
      sql`select count(*) as n from public.notifications where student_id = ${id} and type = 'achievements'`,
    ),
    3,
  );

  // Running it again credits nothing twice. (It may pick up a record written
  // since without going through an award, e.g. the raw review in the test
  // above; after that there is nothing left to find.)
  await sql`select public.gamification_backfill() as r`;
  const again = await sql`select public.gamification_backfill() as r`;
  assert.deepEqual(again[0]!.r, { completions: 0, xp: 0 });
  assert.equal((await student(id)).xp, 243);
  assert.equal(
    await count(
      sql`select count(*) as n from public.learning_completions where student_id = ${id}`,
    ),
    4,
  );
});

// --- XP rules -----------------------------------------------------------------

test("case: 100 XP first, nothing for a same-day replay, 30 on a later day", async () => {
  const s = await newStudent();
  const caseId = await newCase();
  await setClock("2026-03-02T10:00:00Z");
  const first = await completeCase(s.id, caseId);
  assert.equal(first?.xp_awarded, 100);
  assert.equal(first?.award_kind, "first");
  // More saves while in the debrief (notes) are not new completions.
  const notes = await award.caseSave(s.id, caseId, gameAt(caseId, "debrief", 9));
  assert.equal(notes.award, null);
  assert.equal(notes.completions, 1);
  // Replayed the same day: a second completion, no XP.
  await setClock("2026-03-02T15:00:00Z");
  const replay = await completeCase(s.id, caseId);
  assert.equal(replay?.recorded, true);
  assert.equal(replay?.xp_awarded, 0);
  // Later days: 30 each.
  await setClock("2026-03-03T09:00:00Z");
  assert.equal((await completeCase(s.id, caseId))?.xp_awarded, 30);
  await setClock("2026-03-04T09:00:00Z");
  const day3 = await completeCase(s.id, caseId);
  assert.equal(day3?.xp_awarded, 30);
  assert.equal(day3?.award_kind, "repeat");
  assert.equal((await student(s.id)).xp, 160);
  assert.equal(
    await count(
      sql`select count(*) as n from public.learning_completions where student_id = ${s.id}`,
    ),
    4,
  );
});

test("case: a debrief that failed the server check earns nothing", async () => {
  const s = await newStudent();
  const caseId = await newCase();
  await setClock("2026-03-02T10:00:00Z");
  assert.equal(await completeCase(s.id, caseId, false), null);
  const [row] =
    await sql`select completions from public.case_encounters where student_id = ${s.id} and case_id = ${caseId}`;
  assert.equal(row!.completions, 1);
  assert.equal((await student(s.id)).xp, 0);
  // Opening and stepping through a case without finishing earns nothing either.
  const other = await newCase();
  const opened = await award.caseSave(s.id, other, gameAt(other, "investigate", 3));
  assert.equal(opened.award, null);
});

test("OSCE: 80 then 25, once per station per day; attempts with no marks don't count", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const a1 = await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z");
  assert.equal((await award.osce(s.id, a1)).xp_awarded, 80);
  const a2 = await osceAttempt(s.userId, "st-1", "2026-03-10T11:00:00Z");
  const sameDay = await award.osce(s.id, a2);
  assert.equal(sameDay.recorded, true);
  assert.equal(sameDay.xp_awarded, 0);
  const other = await osceAttempt(s.userId, "st-2", "2026-03-10T11:30:00Z");
  assert.equal((await award.osce(s.id, other)).xp_awarded, 80);
  await setClock("2026-03-11T12:00:00Z");
  const a3 = await osceAttempt(s.userId, "st-1", "2026-03-11T10:00:00Z");
  assert.equal((await award.osce(s.id, a3)).xp_awarded, 25);
  const empty = await osceAttempt(s.userId, "st-3", "2026-03-11T10:30:00Z", 0);
  const none = await award.osce(s.id, empty);
  assert.equal(none.recorded, false);
  assert.equal(none.reason, "not_qualifying");
  assert.equal((await student(s.id)).xp, 185);
});

test("exam: 60 for a submitted run, 20 for a later-day retake; unsubmitted or empty runs earn nothing", async () => {
  const s = await newStudent();
  await setClock("2026-04-01T12:00:00Z");
  const exam = await newExam(s.id, 4);
  // Generated and opened, even partly answered: not a completion.
  await answer(exam.attemptId, exam.questionIds, 3);
  assert.equal((await award.exam(s.id, exam.attemptId)).reason, "not_qualifying");
  await submitExam(exam.attemptId, "2026-04-01T11:00:00Z");
  const first = await award.exam(s.id, exam.attemptId);
  assert.equal(first.xp_awarded, 60);
  // Retake the same day: recorded, no XP.
  await retakeExam(exam.attemptId);
  await answer(exam.attemptId, exam.questionIds, 4);
  await submitExam(exam.attemptId, "2026-04-01T11:45:00Z");
  assert.equal((await award.exam(s.id, exam.attemptId)).xp_awarded, 0);
  // Retake on another day: 20.
  await setClock("2026-04-02T12:00:00Z");
  await retakeExam(exam.attemptId);
  await answer(exam.attemptId, exam.questionIds, 2);
  await submitExam(exam.attemptId, "2026-04-02T10:00:00Z");
  assert.equal((await award.exam(s.id, exam.attemptId)).xp_awarded, 20);
  // Submitted with fewer than half the questions answered: not a completed exam.
  const thin = await newExam(s.id, 4);
  await answer(thin.attemptId, thin.questionIds, 1);
  await submitExam(thin.attemptId, "2026-04-02T11:00:00Z");
  assert.equal((await award.exam(s.id, thin.attemptId)).recorded, false);
  assert.equal((await student(s.id)).xp, 80);
});

test("flashcards: 3 XP per card per day, at most 90 a day", async () => {
  const s = await newStudent();
  const cards = await newCards(await newDeck(), 40);
  await setClock("2026-05-01T20:00:00Z");
  const results: Award[] = [];
  for (const card of cards.slice(0, 35)) {
    await review(s.id, card, "2026-05-01T19:00:00Z");
    results.push(await award.card(s.id, card));
  }
  assert.equal(results.filter((r) => r.xp_awarded === 3).length, 30);
  assert.ok(results.slice(30).every((r) => r.recorded && r.xp_awarded === 0));
  // The same card again that day: the same completion.
  await review(s.id, cards[0]!, "2026-05-01T19:30:00Z");
  const again = await award.card(s.id, cards[0]!);
  assert.equal(again.duplicate, true);
  assert.equal((await student(s.id)).xp, 90);
  // Next day the cap starts over and the same cards earn again.
  await setClock("2026-05-02T20:00:00Z");
  for (const card of cards.slice(0, 10)) {
    await review(s.id, card, "2026-05-02T19:00:00Z");
    assert.equal((await award.card(s.id, card)).xp_awarded, 3);
  }
  assert.equal((await student(s.id)).xp, 120);
});

test("labs: 30 XP for a completed module, once per reset; incomplete modules earn nothing", async () => {
  const s = await newStudent();
  await setClock("2026-06-01T10:00:00Z");
  await labProgress(s.userId, "lower-limb", {
    "femoral-triangle": { completedAt: "2026-06-01T09:00:00Z" },
    "hip-joint": {},
  });
  const first = await award.lab(s.id, "lower-limb", [
    "femoral-triangle",
    "hip-joint",
    "ankle-foot",
  ]);
  assert.equal(first.xp_awarded, 30);
  assert.equal(
    await count(
      sql`select count(*) as n from public.learning_completions where student_id = ${s.id}`,
    ),
    1,
  );
  assert.equal((await award.lab(s.id, "lower-limb", ["femoral-triangle"])).duplicate, true);
  // Reset and complete again on a later day: a new completion, but labs pay once.
  await setClock("2026-06-03T10:00:00Z");
  await labProgress(s.userId, "lower-limb", {
    "femoral-triangle": { completedAt: "2026-06-03T09:00:00Z", resetAt: "2026-06-02T09:00:00Z" },
  });
  const redo = await award.lab(s.id, "lower-limb", ["femoral-triangle"]);
  assert.equal(redo.recorded, true);
  assert.equal(redo.duplicate, false);
  assert.equal(redo.xp_awarded, 0);
  // Reset but not yet completed again: nothing.
  await labProgress(s.userId, "lower-limb", {
    "femoral-triangle": { completedAt: "2026-06-03T09:00:00Z", resetAt: "2026-06-04T09:00:00Z" },
  });
  assert.equal((await award.lab(s.id, "lower-limb", ["femoral-triangle"])).recorded, false);
  assert.equal((await student(s.id)).xp, 30);
});

test("reward values come from the central rules table", async () => {
  const s = await newStudent();
  await setClock("2026-03-02T10:00:00Z");
  await sql`update public.gamification_xp_rules set first_xp = 111 where activity_type = 'case'`;
  try {
    assert.equal((await completeCase(s.id, await newCase()))?.xp_awarded, 111);
  } finally {
    await sql`update public.gamification_xp_rules set first_xp = 100 where activity_type = 'case'`;
  }
});

// --- Ownership and access -------------------------------------------------------

test("a student cannot be credited with another student's records", async () => {
  const a = await newStudent();
  const b = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const attempt = await osceAttempt(a.userId, "st-1", "2026-03-10T10:00:00Z");
  assert.equal((await award.osce(b.id, attempt)).recorded, false);
  const exam = await newExam(a.id, 2);
  await answer(exam.attemptId, exam.questionIds, 2);
  await submitExam(exam.attemptId, "2026-03-10T11:00:00Z");
  assert.equal((await award.exam(b.id, exam.attemptId)).recorded, false);
  const [card] = await newCards(await newDeck(), 1);
  await review(a.id, card!, "2026-03-10T11:00:00Z");
  assert.equal((await award.card(b.id, card!)).recorded, false);
  await labProgress(a.userId, "lower-limb", {
    "hip-joint": { completedAt: "2026-03-10T09:00:00Z" },
  });
  assert.equal((await award.lab(b.id, "lower-limb", ["hip-joint"])).recorded, false);
  assert.equal((await student(b.id)).xp, 0);
  // A's own records still count for A.
  assert.equal((await award.osce(a.id, attempt)).xp_awarded, 80);
  assert.equal((await student(b.id)).xp, 0);
});

test("cards from another student's private deck don't qualify; saved decks do", async () => {
  const owner = await newStudent();
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const privateDeck = await newDeck(false, owner.id);
  const [card] = await newCards(privateDeck, 1);
  await review(s.id, card!, "2026-03-10T11:00:00Z");
  assert.equal((await award.card(s.id, card!)).recorded, false);
  await sql`insert into public.saved_decks (student_id, deck_id) values (${s.id}, ${privateDeck})`;
  assert.equal((await award.card(s.id, card!)).xp_awarded, 3);
  const ownDeck = await newDeck(false, s.id);
  const [own] = await newCards(ownDeck, 1);
  await review(s.id, own!, "2026-03-10T11:10:00Z");
  assert.equal((await award.card(s.id, own!)).xp_awarded, 3);
});

test("the browser roles can't read or call anything; the backend can't write XP directly", async () => {
  const s = await newStudent();
  for (const role of ["anon", "authenticated"] as const) {
    await rejects(asRole(role, "select count(*) as r from public.xp_events"), /permission denied/);
    await rejects(
      asRole(role, "select count(*) as r from public.learning_completions"),
      /permission denied/,
    );
    await rejects(
      asRole(role, "select public.gamification_award_osce_attempt($1, gen_random_uuid()) as r", [
        s.id,
      ]),
      /permission denied/,
    );
    await rejects(
      asRole(role, "select public.gamification_summary($1) as r", [s.id]),
      /permission denied/,
    );
    await rejects(
      asRole(role, "select public.recompute_mastery($1) as r", [s.id]),
      /permission denied/,
    );
  }
  await rejects(
    service(
      "insert into public.xp_events (student_id, source_type, source_id, xp_amount) values ($1, 'case', gen_random_uuid(), 5000) returning 1 as r",
      [s.id],
    ),
    /permission denied/,
  );
  await rejects(
    service("update public.students set xp = 5000 where id = $1 returning 1 as r", [s.id]),
    /managed by the gamification functions/,
  );
  await rejects(
    service("update public.students set level = 5 where id = $1 returning 1 as r", [s.id]),
    /managed by the gamification functions/,
  );
  await rejects(
    service(
      "insert into public.student_achievements (student_id, achievement_id) select $1, id from public.achievements where code = 'seven_day_run' returning 1 as r",
      [s.id],
    ),
    /permission denied/,
  );
  await rejects(
    service("select public.gamification_record_completion($1, 'case', 'x', 'forged', now()) as r", [
      s.id,
    ]),
    /permission denied/,
  );
  await rejects(service("select public.gamification_backfill() as r"), /permission denied/);
  // Ordinary profile edits still work.
  await service(
    "update public.students set study_goal = 'Pass finals' where id = $1 returning 1 as r",
    [s.id],
  );
  assert.equal((await student(s.id)).xp, 0);
  // The legacy recalculation entry points are gone.
  assert.equal(
    await count(
      sql`select count(*) as n from pg_proc where proname in ('refresh_student_progress', 'check_student_achievements', 'award_activity_xp', 'on_xp_event')`,
    ),
    0,
  );
});

test("deleting a student removes their gamification records", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  await award.osce(s.id, await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z"));
  await service("delete from public.students where id = $1 returning 1 as r", [s.id]);
  assert.equal(
    await count(sql`select count(*) as n from public.xp_events where student_id = ${s.id}`),
    0,
  );
  assert.equal(
    await count(
      sql`select count(*) as n from public.learning_completions where student_id = ${s.id}`,
    ),
    0,
  );
  assert.equal(
    await count(sql`select count(*) as n from public.study_days where student_id = ${s.id}`),
    0,
  );
});

// --- Retries and concurrency ----------------------------------------------------

test("a retried award returns the original outcome and awards nothing new", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const attempt = await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z");
  const first = await award.osce(s.id, attempt);
  const retry = await award.osce(s.id, attempt);
  assert.equal(first.duplicate, false);
  assert.equal(retry.duplicate, true);
  assert.equal(retry.xp_awarded, 80);
  assert.equal(retry.completion_id, first.completion_id);
  assert.deepEqual(retry.new_badges, []);
  assert.equal((await student(s.id)).xp, 80);
});

test("20 concurrent identical requests award exactly once", async () => {
  const pool = db.pool(20);
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const attempt = await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z");
  const results = await Promise.all(
    Array.from({ length: 20 }, () => award.osce(s.id, attempt, pool)),
  );
  assert.equal(results.filter((r) => !r.duplicate).length, 1);
  assert.ok(results.every((r) => r.xp_awarded === 80));
  assert.equal(
    await count(sql`select count(*) as n from public.xp_events where student_id = ${s.id}`),
    1,
  );
  assert.equal((await student(s.id)).xp, 80);
  const unlocked = results.flatMap((r) => r.new_badges.map((b) => b.code));
  assert.deepEqual(unlocked, ["at_the_bedside"]);
});

test("concurrent flashcard awards never exceed the daily cap", async () => {
  const pool = db.pool(20);
  const s = await newStudent();
  const cards = await newCards(await newDeck(), 40);
  await setClock("2026-05-01T20:00:00Z");
  for (const card of cards) await review(s.id, card, "2026-05-01T19:00:00Z");
  const results = await Promise.all(cards.map((card) => award.card(s.id, card, pool)));
  assert.equal(
    results.reduce((sum, r) => sum + r.xp_awarded, 0),
    90,
  );
  assert.equal(
    await count(
      sql`select count(*) as n from public.learning_completions where student_id = ${s.id}`,
    ),
    40,
  );
  assert.equal((await student(s.id)).xp, 90);
});

test("concurrent saves of the same debrief count one completion", async () => {
  const pool = db.pool(10);
  const s = await newStudent();
  const caseId = await newCase();
  await setClock("2026-03-02T10:00:00Z");
  await award.caseSave(s.id, caseId, gameAt(caseId, "investigate", 5));
  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      award.caseSave(s.id, caseId, gameAt(caseId, "debrief", 9), true, pool),
    ),
  );
  assert.equal(results.filter((r) => r.award).length, 1);
  const [row] =
    await sql`select completions from public.case_encounters where student_id = ${s.id} and case_id = ${caseId}`;
  assert.equal(row!.completions, 1);
  assert.equal((await student(s.id)).xp, 100);
});

test("concurrent awards of different activities all land, without deadlocks", async () => {
  const pool = db.pool(12);
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const attempts = await Promise.all(
    [1, 2, 3].map((n) => osceAttempt(s.userId, `st-${n}`, "2026-03-10T10:00:00Z")),
  );
  const exam = await newExam(s.id, 2);
  await answer(exam.attemptId, exam.questionIds, 2);
  await submitExam(exam.attemptId, "2026-03-10T11:00:00Z");
  const cards = await newCards(await newDeck(), 5);
  for (const card of cards) await review(s.id, card, "2026-03-10T11:00:00Z");
  const cases = await Promise.all([newCase(), newCase()]);
  for (const caseId of cases) await award.caseSave(s.id, caseId, gameAt(caseId, "investigate", 5));
  await Promise.all([
    ...attempts.map((a) => award.osce(s.id, a, pool)),
    award.exam(s.id, exam.attemptId, pool),
    ...cards.map((c) => award.card(s.id, c, pool)),
    ...cases.map((c) => award.caseSave(s.id, c, gameAt(c, "debrief", 9), true, pool)),
  ]);
  assert.equal((await student(s.id)).xp, 3 * 80 + 60 + 5 * 3 + 2 * 100);
  assert.ok((await badges(s.id)).includes("all_rounder"));
});

// --- Levels ---------------------------------------------------------------------

test("level thresholds: 0, 250, 750, 1500, 3000, and 5 is the last", async () => {
  const cases: [number, number][] = [
    [0, 1],
    [249, 1],
    [250, 2],
    [749, 2],
    [750, 3],
    [1499, 3],
    [1500, 4],
    [2999, 4],
    [3000, 5],
    [999999, 5],
  ];
  for (const [xp, level] of cases) {
    const [row] = await sql`select public.gamification_level_for_xp(${xp}) as level`;
    assert.equal(row!.level, level, `${xp} XP`);
  }
});

test("levels change exactly at the thresholds through real awards", async () => {
  const s = await newStudent();
  await setClock("2026-03-02T10:00:00Z");
  const steps: [number, number, boolean][] = [
    // [case first_xp, expected level after, leveled up]
    [249, 1, false],
    [1, 2, true],
    [499, 2, false],
    [1, 3, true], // 750
    [749, 3, false], // 1499
    [1, 4, true], // 1500
    [1499, 4, false], // 2999
    [1, 5, true], // 3000
    [5000, 5, false],
  ];
  try {
    for (const [xp, level, up] of steps) {
      await sql`update public.gamification_xp_rules set first_xp = ${xp} where activity_type = 'case'`;
      const result = await completeCase(s.id, await newCase());
      assert.equal(result?.level, level, `after +${xp}`);
      assert.equal(result?.leveled_up, up, `level up after +${xp}`);
    }
  } finally {
    await sql`update public.gamification_xp_rules set first_xp = 100 where activity_type = 'case'`;
  }
  const top = await summary(s.id);
  assert.equal(top.xp, 8000);
  assert.equal(top.level, 5);
  assert.equal(top.max_level, 5);
  assert.equal(top.next_level_min_xp, null);
});

test("the summary reports level bounds for the progress bar", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  for (const n of [1, 2, 3, 4]) {
    await award.osce(s.id, await osceAttempt(s.userId, `st-${n}`, "2026-03-10T10:00:00Z"));
  }
  const now = await summary(s.id);
  assert.equal(now.xp, 320);
  assert.equal(now.level, 2);
  assert.equal(now.level_min_xp, 250);
  assert.equal(now.next_level_min_xp, 750);
});

// --- Streaks --------------------------------------------------------------------

test("several activities on one day count as one study day", async () => {
  const s = await newStudent();
  await setClock("2026-07-01T18:00:00Z");
  for (const n of [1, 2, 3])
    await award.osce(s.id, await osceAttempt(s.userId, `st-${n}`, "2026-07-01T10:00:00Z"));
  assert.equal((await student(s.id)).streak_days, 1);
  const [day] = await sql`select completions from public.study_days where student_id = ${s.id}`;
  assert.equal(day!.completions, 3);
});

test("consecutive days extend the streak, a missed day breaks it, the longest is kept", async () => {
  const s = await newStudent();
  const [card] = await newCards(await newDeck(), 1);
  const studyOn = async (day: string) => {
    await setClock(`${day}T20:00:00Z`);
    await review(s.id, card!, `${day}T19:00:00Z`);
    return award.card(s.id, card!);
  };
  await studyOn("2026-07-01");
  await studyOn("2026-07-02");
  const third = await studyOn("2026-07-03");
  assert.equal(third.current_streak, 3);
  assert.deepEqual(
    third.new_badges.map((b) => b.code),
    ["three_day_run"],
  );
  // 4 July missed; 5 July starts again.
  const restart = await studyOn("2026-07-05");
  assert.equal(restart.current_streak, 1);
  assert.equal(restart.longest_streak, 3);
  // The summary keeps a streak through "yesterday" and drops it after a full missed day.
  await setClock("2026-07-06T12:00:00Z");
  assert.equal((await summary(s.id)).current_streak, 1);
  assert.equal((await summary(s.id)).studied_today, false);
  await setClock("2026-07-07T00:30:00Z");
  const lapsed = await summary(s.id);
  assert.equal(lapsed.current_streak, 0);
  assert.equal(lapsed.longest_streak, 3);
  assert.equal(
    await count(sql`select count(*) as n from public.study_days where student_id = ${s.id}`),
    4,
  );
});

test("study days follow the student's timezone across midnight", async () => {
  // 21:30 and 22:30 UTC on 1 March: the same day in UTC, two days in Kigali (UTC+2).
  const kigali = await newStudent("Africa/Kigali");
  const utc = await newStudent("UTC");
  await setClock("2026-03-01T23:00:00Z");
  for (const s of [kigali, utc]) {
    await award.osce(s.id, await osceAttempt(s.userId, "st-1", "2026-03-01T21:30:00Z"));
    await award.osce(s.id, await osceAttempt(s.userId, "st-2", "2026-03-01T22:30:00Z"));
  }
  const days = async (id: string) =>
    (
      await sql`select study_day::text as d from public.study_days where student_id = ${id} order by 1`
    ).map((r) => r.d);
  assert.deepEqual(await days(kigali.id), ["2026-03-01", "2026-03-02"]);
  assert.deepEqual(await days(utc.id), ["2026-03-01"]);
  assert.equal((await student(kigali.id)).streak_days, 2);
  assert.equal((await student(utc.id)).streak_days, 1);
  // West of UTC: 07:30 UTC on 2 March is still 1 March in Los Angeles.
  const la = await newStudent("America/Los_Angeles");
  await setClock("2026-03-02T09:00:00Z");
  await award.osce(la.id, await osceAttempt(la.userId, "st-1", "2026-03-02T07:30:00Z"));
  await award.osce(la.id, await osceAttempt(la.userId, "st-2", "2026-03-02T08:30:00Z"));
  assert.deepEqual(await days(la.id), ["2026-03-01", "2026-03-02"]);
});

test("streaks hold across a daylight-saving change", async () => {
  // New York springs forward on 8 March 2026: that calendar day has 23 hours.
  const s = await newStudent("America/New_York");
  const at = ["2026-03-08T04:30:00Z", "2026-03-09T03:30:00Z", "2026-03-10T03:30:00Z"]; // 23:30 local, 7–9 March
  for (const [i, time] of at.entries()) {
    await setClock(time);
    await award.osce(s.id, await osceAttempt(s.userId, `st-${i}`, time));
  }
  const days = (
    await sql`select study_day::text as d from public.study_days where student_id = ${s.id} order by 1`
  ).map((r) => r.d);
  assert.deepEqual(days, ["2026-03-07", "2026-03-08", "2026-03-09"]);
  assert.equal((await student(s.id)).streak_days, 3);
});

test("a flashcard's 'once a day' follows the student's calendar too", async () => {
  const s = await newStudent("Africa/Kigali");
  const [card] = await newCards(await newDeck(), 1);
  await setClock("2026-03-01T23:00:00Z");
  await review(s.id, card!, "2026-03-01T21:59:00Z"); // 23:59 in Kigali
  assert.equal((await award.card(s.id, card!)).xp_awarded, 3);
  await review(s.id, card!, "2026-03-01T22:01:00Z"); // 00:01 the next day
  assert.equal((await award.card(s.id, card!)).xp_awarded, 3);
});

test("the timezone is validated and stays as first stored", async () => {
  const s = await newStudent(null);
  assert.equal((await summary(s.id)).timezone_set, false);
  await rejects(
    service("select public.gamification_set_timezone($1, 'Mars/Olympus') as r", [s.id]),
    /invalid_timezone/,
  );
  assert.equal(
    await service("select public.gamification_set_timezone($1, 'Africa/Kigali') as r", [s.id]),
    "Africa/Kigali",
  );
  assert.equal(
    await service("select public.gamification_set_timezone($1, 'Europe/London') as r", [s.id]),
    "Africa/Kigali",
  );
  const now = await summary(s.id);
  assert.equal(now.timezone, "Africa/Kigali");
  assert.equal(now.timezone_set, true);
});

test("completions dated in the future are refused", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  const attempt = await osceAttempt(s.userId, "st-1", "2026-03-11T12:00:00Z");
  await rejects(award.osce(s.id, attempt), /completion_in_future/);
  assert.equal((await student(s.id)).xp, 0);
});

// --- Badges ---------------------------------------------------------------------

test("case badges: first case, then five different cases (replays don't count)", async () => {
  const s = await newStudent();
  const first = await newCase();
  for (const [i, day] of [
    "2026-08-01",
    "2026-08-02",
    "2026-08-03",
    "2026-08-04",
    "2026-08-05",
  ].entries()) {
    await setClock(`${day}T10:00:00Z`);
    const result = await completeCase(s.id, first);
    if (i === 0)
      assert.deepEqual(
        result?.new_badges.map((b) => b.code),
        ["case_starter"],
      );
  }
  assert.ok(!(await badges(s.id)).includes("clinical_apprentice"));
  for (let i = 0; i < 4; i += 1) await completeCase(s.id, await newCase());
  assert.ok((await badges(s.id)).includes("clinical_apprentice"));
  assert.equal(
    await count(
      sql`select count(*) as n from public.student_achievements where student_id = ${s.id}`,
    ),
    (await badges(s.id)).length,
  );
});

test("OSCE badges: first station, then five different stations", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  for (let i = 0; i < 4; i += 1)
    await award.osce(s.id, await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z"));
  assert.deepEqual(await badges(s.id), ["at_the_bedside"]);
  for (const n of [2, 3, 4])
    await award.osce(s.id, await osceAttempt(s.userId, `st-${n}`, "2026-03-10T10:00:00Z"));
  assert.ok(!(await badges(s.id)).includes("station_ready"));
  const fifth = await award.osce(s.id, await osceAttempt(s.userId, "st-5", "2026-03-10T10:00:00Z"));
  assert.deepEqual(
    fifth.new_badges.map((b) => b.code),
    ["station_ready"],
  );
});

test("Recall Regular at 50 different cards, even past the day's XP cap", async () => {
  const s = await newStudent();
  const cards = await newCards(await newDeck(), 50);
  await setClock("2026-05-01T20:00:00Z");
  let last: Award | undefined;
  for (const card of cards) {
    await review(s.id, card, "2026-05-01T19:00:00Z");
    last = await award.card(s.id, card);
  }
  assert.equal(last?.xp_awarded, 0);
  assert.deepEqual(
    last?.new_badges.map((b) => b.code),
    ["recall_regular"],
  );
});

test("All-Rounder needs a case, an OSCE station, an exam and a flashcard (labs don't substitute)", async () => {
  const s = await newStudent();
  await setClock("2026-03-10T12:00:00Z");
  await completeCase(s.id, await newCase());
  await award.osce(s.id, await osceAttempt(s.userId, "st-1", "2026-03-10T10:00:00Z"));
  await labProgress(s.userId, "lower-limb", {
    "hip-joint": { completedAt: "2026-03-10T09:00:00Z" },
  });
  await award.lab(s.id, "lower-limb", ["hip-joint"]);
  const [card] = await newCards(await newDeck(), 1);
  await review(s.id, card!, "2026-03-10T11:00:00Z");
  await award.card(s.id, card!);
  assert.ok(!(await badges(s.id)).includes("all_rounder"));
  const exam = await newExam(s.id, 2);
  await answer(exam.attemptId, exam.questionIds, 2);
  await submitExam(exam.attemptId, "2026-03-10T11:30:00Z");
  const last = await award.exam(s.id, exam.attemptId);
  assert.deepEqual(
    last.new_badges.map((b) => b.code),
    ["all_rounder"],
  );
});

test("Lab Explorer at five different modules; Seven-Day Run unlocks once", async () => {
  const s = await newStudent();
  const modules = [
    "femoral-triangle",
    "hip-joint",
    "ankle-foot",
    "leg-compartments",
    "popliteal-fossa-knee",
  ];
  await setClock("2026-09-01T10:00:00Z");
  await labProgress(
    s.userId,
    "lower-limb",
    Object.fromEntries(
      modules.slice(0, 4).map((m) => [m, { completedAt: "2026-09-01T09:00:00Z" }]),
    ),
  );
  await award.lab(s.id, "lower-limb", modules);
  assert.ok(!(await badges(s.id)).includes("lab_explorer"));
  await labProgress(
    s.userId,
    "lower-limb",
    Object.fromEntries(modules.map((m) => [m, { completedAt: "2026-09-01T09:00:00Z" }])),
  );
  const fifth = await award.lab(s.id, "lower-limb", modules);
  assert.equal(fifth.xp_awarded, 30);
  assert.deepEqual(
    fifth.new_badges.map((b) => b.code),
    ["lab_explorer"],
  );

  const [card] = await newCards(await newDeck(), 1);
  for (let day = 1; day <= 9; day += 1) {
    const date = `2026-09-${String(day).padStart(2, "0")}`;
    await setClock(`${date}T20:00:00Z`);
    await review(s.id, card!, `${date}T19:00:00Z`);
    await award.card(s.id, card!);
  }
  const held = await badges(s.id);
  assert.equal(held.filter((code) => code === "seven_day_run").length, 1);
  assert.equal((await student(s.id)).longest_streak, 9);
  assert.equal(
    await count(
      sql`select count(*) as n from public.student_achievements sa join public.achievements a on a.id = sa.achievement_id where sa.student_id = ${s.id} and a.code = 'seven_day_run'`,
    ),
    1,
  );
});

test("legacy badges are kept but no longer offered", async () => {
  const rows = await sql`select code, is_active from public.achievements`;
  assert.equal(rows.filter((r) => r.is_active).length, 9);
  assert.ok(rows.filter((r) => !r.is_active).every((r) => r.code === null));
  assert.ok(rows.length > 9);
});

// --- Consistency ----------------------------------------------------------------

test("every student's totals match the ledger, and rebuilding changes nothing", async () => {
  const before =
    await sql`select id, xp, level, streak_days, longest_streak, streak_last_day from public.students order by id`;
  const mismatched = await sql`
    select s.id from public.students s
    left join (select student_id, sum(xp_amount)::int as total from public.xp_events group by 1) x on x.student_id = s.id
    where s.xp <> coalesce(x.total, 0) or s.level <> public.gamification_level_for_xp(s.xp)`;
  assert.equal(mismatched.length, 0);
  await sql`select public.gamification_rebuild_all()`;
  const after =
    await sql`select id, xp, level, streak_days, longest_streak, streak_last_day from public.students order by id`;
  assert.deepEqual(after, before);
});

// ===========================================================================
// Runner
// ===========================================================================

async function main() {
  db = await startTestDatabase();
  sql = db.sql;
  let failed = 0;
  try {
    await db.migrateTo("20261204120000_case_encounters.sql");
    await prepareBeforeMigration();
    const applied = await db.migrateTo();
    assert.ok(
      applied.some((name) => name.includes("gamification_backend")),
      "gamification migration applied",
    );
    // Move between days by replacing the one clock the functions read.
    await sql.unsafe(`
      CREATE TABLE public.test_clock (t timestamptz);
      INSERT INTO public.test_clock VALUES (NULL);
      CREATE OR REPLACE FUNCTION public.gamification_clock() RETURNS timestamptz
        LANGUAGE sql STABLE AS $$ SELECT COALESCE((SELECT t FROM public.test_clock), now()) $$;
    `);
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
  console.log(`\n${tests.length - failed}/${tests.length} gamification tests passed`);
  if (failed) process.exit(1);
}

await main();
