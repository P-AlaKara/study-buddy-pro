import * as assert from "node:assert/strict";
import {
  applyAction,
  beginCase,
  createInitialState,
  type GameState,
} from "../src/features/case-challenge/engine.js";
import { theLongFlight } from "../src/features/case-challenge/cases/index.js";
import {
  isEncounterInProgress,
  isSavedGame,
  pickEncounter,
  restoreEncounter,
} from "../src/features/case-challenge/encounter-validity.js";
import { FEMORAL_TRIANGLE_MODULE as M } from "../src/features/anatomy-lab/pathways/content/femoral-triangle";
import type { PathwayProgress } from "../src/features/anatomy-lab/pathways/progress/model";
import {
  anatomyItem,
  caseItem,
  CONTINUE_LIMIT,
  continueView,
  examItem,
  lastActiveLabel,
  resumeHref,
  selectContinueItems,
  type ContinueItem,
  type ExamAttemptRow,
} from "../src/features/home/continue-activity";
import { weekStartUtc, weekStrip } from "../src/features/home/week-activity";

type Test = { name: string; run: () => void };
const tests: Test[] = [];
function test(name: string, run: () => void): void {
  tests.push({ name, run });
}

const CASE = theLongFlight;
const T0 = "2026-12-01T09:00:00.000Z";

function started(): GameState {
  return beginCase(createInitialState(CASE), CASE);
}
function withOneAction(): GameState {
  return applyAction(started(), CASE, "ask_travel");
}
function caseRow(game: unknown, updatedAt = T0) {
  return { caseId: CASE.id, game, updatedAt };
}
function item(key: string, lastActiveAt: string): ContinueItem {
  return {
    key,
    kind: "case",
    title: key,
    typeLabel: "Clinical case",
    progressLabel: "",
    lastActiveAt,
    resume: { kind: "case", caseId: key },
  };
}
const exam = (over: Partial<ExamAttemptRow> = {}): ExamAttemptRow => ({
  examId: "e1",
  title: "Cardiology block",
  examStatus: "ready",
  attemptStatus: "in_progress",
  questionCount: 10,
  answered: 3,
  currentIndex: 3,
  lastActiveAt: T0,
  ...over,
});

// ------------------------------------------------------------------ clinical cases

test("a started case with an action is resumable, described from real state", () => {
  const result = caseItem(caseRow(withOneAction()), CASE);
  assert.ok(result);
  assert.equal(result.kind, "case");
  assert.equal(result.title, CASE.title);
  assert.equal(result.typeLabel, "Clinical case");
  assert.equal(result.progressLabel, "1 action taken");
  assert.equal(result.lastActiveAt, T0);
  assert.deepEqual(result.resume, { kind: "case", caseId: CASE.id });
});

test("a case that was started but has no actions yet says so", () => {
  assert.equal(caseItem(caseRow(started()), CASE)?.progressLabel, "Just started");
});

test("a case that was only opened (still at the hook) is not in progress", () => {
  assert.equal(caseItem(caseRow(createInitialState(CASE)), CASE), null);
});

test("a finished case (debrief) never appears as unfinished", () => {
  const done: GameState = { ...withOneAction(), phase: "debrief", status: "complete" };
  assert.equal(isEncounterInProgress(done), false);
  assert.equal(caseItem(caseRow(done), CASE), null);
});

test("a case that is no longer published is dropped", () => {
  assert.equal(caseItem(caseRow(withOneAction()), undefined), null);
});

test("a save that no longer fits the republished case is dropped", () => {
  const game = withOneAction();
  const stale: GameState = {
    ...game,
    completedActions: [{ ...game.completedActions[0]!, actionId: "removed_action" }],
  };
  assert.equal(caseItem(caseRow(stale), CASE), null);
});

test("malformed or mismatched saves are rejected", () => {
  assert.equal(caseItem(caseRow({ version: 1 }), CASE), null);
  assert.equal(caseItem(caseRow(null), CASE), null);
  assert.equal(caseItem({ ...caseRow(withOneAction()), caseId: "another-case" }, CASE), null);
  assert.equal(isSavedGame({ ...withOneAction(), phase: "paused" }, CASE.id), false);
});

// ------------------------------------------------------------------ exams

test("an in-progress exam with answers is resumable", () => {
  const result = examItem(exam());
  assert.ok(result);
  assert.equal(result.progressLabel, "3 of 10 answered");
  assert.equal(result.typeLabel, "Practice exam");
  assert.deepEqual(result.resume, { kind: "exam", examId: "e1" });
});

test("submitted exams and exams that cannot be taken are excluded", () => {
  assert.equal(examItem(exam({ attemptStatus: "submitted" })), null);
  assert.equal(examItem(exam({ examStatus: "generating" })), null);
  assert.equal(examItem(exam({ examStatus: "failed" })), null);
  assert.equal(examItem(exam({ questionCount: 0 })), null);
  assert.ok(examItem(exam({ examStatus: "partial" })));
});

test("an exam that was only opened is not in progress; a moved position is", () => {
  assert.equal(examItem(exam({ answered: 0, currentIndex: 0 })), null);
  assert.equal(examItem(exam({ answered: 0, currentIndex: 4 }))?.progressLabel, "0 of 10 answered");
});

// ------------------------------------------------------------------ anatomy pathways

const firstStep = M.stages[0]!.steps[0]!;
const secondStep = M.stages[0]!.steps[1]!;
function pathway(module: Partial<PathwayProgress["modules"][string]>): PathwayProgress {
  return {
    pathwayId: "lower-limb",
    contentVersion: "1",
    lastModuleId: M.id,
    updatedAt: T0,
    modules: {
      [M.id]: {
        moduleId: M.id,
        contentVersion: M.version,
        completedSteps: {},
        completedStages: {},
        ...module,
      },
    },
  };
}

test("a started anatomy module resumes at the saved step", () => {
  const result = anatomyItem(
    pathway({
      completedSteps: { [firstStep.id]: "2026-12-02T10:00:00.000Z" },
      position: { stage: M.stages[0]!.key, stepId: secondStep.id, at: "2026-12-02T10:05:00.000Z" },
    }),
  );
  assert.ok(result);
  assert.equal(result.title, M.title);
  assert.equal(result.typeLabel, "Anatomy Lab");
  assert.equal(result.lastActiveAt, "2026-12-02T10:05:00.000Z");
  assert.deepEqual(result.resume, {
    kind: "anatomy",
    pathwayId: "lower-limb",
    moduleId: M.id,
    stage: M.stages[0]!.key,
    stepId: secondStep.id,
  });
});

test("completed, untouched or unknown anatomy progress is excluded", () => {
  assert.equal(
    anatomyItem(
      pathway({
        completedSteps: { [firstStep.id]: T0 },
        completedAt: "2026-12-02T11:00:00.000Z",
      }),
    ),
    null,
  );
  assert.equal(anatomyItem(pathway({})), null);
  assert.equal(
    anatomyItem({ ...pathway({ completedSteps: { [firstStep.id]: T0 } }), pathwayId: "nope" }),
    null,
  );
  assert.equal(
    anatomyItem(pathway({ position: { stage: "discover", stepId: "not-a-step", at: T0 } })),
    null,
  );
});

// ------------------------------------------------------------------ selection

test("items are ordered by most recent activity and capped", () => {
  const picked = selectContinueItems([
    item("old", "2026-11-01T00:00:00Z"),
    null,
    item("newest", "2026-12-03T00:00:00Z"),
    item("middle", "2026-12-02T00:00:00Z"),
    item("recent", "2026-12-02T12:00:00Z"),
  ]);
  assert.equal(CONTINUE_LIMIT, 3);
  assert.deepEqual(
    picked.map((i) => i.key),
    ["newest", "recent", "middle"],
  );
});

test("duplicates are dropped and unreadable times sort last", () => {
  const picked = selectContinueItems(
    [item("a", "not a date"), item("b", T0), item("b", "2026-12-03T00:00:00Z")],
    5,
  );
  assert.deepEqual(
    picked.map((i) => i.key),
    ["b", "a"],
  );
  assert.equal(picked[0]!.lastActiveAt, T0, "first occurrence of a key wins");
});

test("no candidates gives an empty list", () => {
  assert.deepEqual(selectContinueItems([null, null]), []);
});

// ------------------------------------------------------------------ empty / loading / error states

test("the section picks the right state", () => {
  assert.equal(continueView({ status: "loading" }), "loading");
  assert.equal(continueView({ status: "error" }), "error");
  assert.equal(
    continueView({ status: "ready", data: { items: [item("x", T0)], hasHistory: true } }),
    "items",
  );
  assert.equal(
    continueView({ status: "ready", data: { items: [], hasHistory: false } }),
    "first-time",
  );
  assert.equal(
    continueView({ status: "ready", data: { items: [], hasHistory: true } }),
    "caught-up",
  );
});

// ------------------------------------------------------------------ resume behaviour

test("Resume opens the right route and restores position", () => {
  assert.equal(resumeHref({ kind: "case", caseId: CASE.id }), `/cases/${CASE.id}`);
  assert.equal(resumeHref({ kind: "exam", examId: "e1" }), "/exams/e1?mode=take");
  assert.equal(
    resumeHref({
      kind: "anatomy",
      pathwayId: "lower-limb",
      moduleId: M.id,
      stage: "interact",
      stepId: "step-1",
    }),
    `/labs/anatomy/learn/lower-limb/${M.id}?stage=interact&step=step-1`,
  );
});

test("opening a case restores the copy that got further", () => {
  const behind = { game: started(), notes: "" };
  const ahead = { game: withOneAction(), notes: "remote notes" };
  assert.equal(pickEncounter(null, null), "none");
  assert.equal(pickEncounter(behind, null), "local");
  assert.equal(pickEncounter(null, ahead), "remote");
  assert.equal(pickEncounter(behind, ahead), "remote");
  assert.equal(pickEncounter(ahead, behind), "local");
  assert.equal(
    pickEncounter(ahead, { ...ahead, notes: "older notes" }),
    "local",
    "ties keep local",
  );
});

test("a stored encounter is restored only if it still fits the case", () => {
  const game = withOneAction();
  assert.deepEqual(restoreEncounter({ game, notes: "n" }, CASE), { game, notes: "n" });
  assert.deepEqual(restoreEncounter({ game }, CASE), { game, notes: "" });
  assert.equal(restoreEncounter(null, CASE), null);
  assert.equal(restoreEncounter({ game: { ...game, harmfulActionIds: ["gone"] } }, CASE), null);
});

test("last activity reads naturally", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  assert.equal(lastActiveLabel("2026-12-04T11:59:40Z", now), "Just now");
  assert.equal(lastActiveLabel("2026-12-04T11:59:00Z", now), "1 minute ago");
  assert.equal(lastActiveLabel("2026-12-04T11:15:00Z", now), "45 minutes ago");
  assert.equal(lastActiveLabel("2026-12-04T09:00:00Z", now), "3 hours ago");
  assert.equal(lastActiveLabel("2026-12-03T10:00:00Z", now), "Yesterday");
  assert.equal(lastActiveLabel("2026-12-01T12:00:00Z", now), "3 days ago");
  assert.equal(lastActiveLabel("garbage", now), "");
});

test("week strip runs Monday to Sunday in UTC and marks today, past and future", () => {
  // Saturday 2026-12-05, late evening UTC.
  const now = new Date("2026-12-05T22:30:00Z");
  assert.equal(weekStartUtc(now).toISOString(), "2026-11-30T00:00:00.000Z");
  const days = weekStrip(["2026-12-02", "2026-12-03", "2026-12-05", "2026-11-29"], now);
  assert.deepEqual(
    days.map((d) => d.label),
    ["M", "T", "W", "T", "F", "S", "S"],
  );
  assert.deepEqual(
    days.map((d) => d.active),
    [false, false, true, true, false, true, false],
  );
  assert.equal(days.find((d) => d.isToday)?.date, "2026-12-05");
  assert.deepEqual(
    days.filter((d) => d.isFuture).map((d) => d.date),
    ["2026-12-06"],
  );
  // On a Sunday the week still started the previous Monday.
  assert.equal(
    weekStartUtc(new Date("2026-12-06T08:00:00Z")).toISOString(),
    "2026-11-30T00:00:00.000Z",
  );
  // Monday starts its own week.
  assert.equal(
    weekStartUtc(new Date("2026-12-07T00:00:00Z")).toISOString(),
    "2026-12-07T00:00:00.000Z",
  );
});

let passed = 0;
for (const entry of tests) {
  try {
    entry.run();
    passed += 1;
    console.log(`✓ ${entry.name}`);
  } catch (error) {
    console.error(`✗ ${entry.name}`);
    throw error;
  }
}
console.log(`\n${passed} home continue tests passed`);
