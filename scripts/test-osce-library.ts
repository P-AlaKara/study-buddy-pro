// Library-wide checks for the OSCE station bank: coverage targets, stable
// identifiers, required content, asset references, and that every station can
// be opened, completed, scored and reviewed in Learn, Practice and Exam modes.
import * as assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { ECG_PRESETS } from "../src/features/case-challenge/schema.js";
import {
  findOsceStation,
  OSCE_SCENARIOS,
  scenariosOfType,
  supportedFormats,
} from "../src/features/osce/catalog.js";
import { createOsceDebrief } from "../src/features/osce/debrief.js";
import {
  answerExaminerQuestion,
  createInitialOsceState,
  endConsultation,
  enterRoom,
  getAvailableCards,
  selectOsceCard,
  type OsceState,
} from "../src/features/osce/engine.js";
import { evaluateConversationAttempt } from "../src/features/osce/evaluation.js";
import { replayTaskAttempt } from "../src/features/osce/replay.js";
import {
  OSCE_MODES,
  OSCE_STATION_TYPES,
  type OsceMode,
  type OsceStation,
  type OsceStationType,
} from "../src/features/osce/schema.js";
import { OSCE_STATIONS } from "../src/features/osce/stations/index.js";
import { OSCE_TASK_STATIONS } from "../src/features/osce/stations/tasks/index.js";
import {
  answerTaskItem,
  answerTaskViva,
  createTaskState,
  evaluateTaskAttempt,
  finishTask,
  startTask,
  type TaskState,
} from "../src/features/osce/task-engine.js";
import type { OsceTaskStation } from "../src/features/osce/task-schema.js";

type Test = { name: string; run: () => void };
const tests: Test[] = [];
function test(name: string, run: () => void): void {
  tests.push({ name, run });
}

/** Minimum number of stations required for each station type. */
const REQUIRED_COUNTS: Record<OsceStationType, number> = {
  history_taking: 15,
  communication: 5,
  data_interpretation: 15,
  clinical_reasoning: 5,
  handover: 5,
};

const ID_PREFIX: Record<OsceStationType, string> = {
  history_taking: "hx",
  communication: "comm",
  data_interpretation: "data",
  clinical_reasoning: "reason",
  handover: "handover",
};

const PUBLIC_DIR = join(process.cwd(), "public");
const ADULT_NAME = /\b(?:Mr|Mrs|Ms|Miss) ([A-Z][a-z]+ [A-Z][a-z]+)/g;

function filled(value: unknown, label: string): void {
  assert.equal(typeof value, "string", `${label} should be text`);
  assert.ok((value as string).trim().length > 0, `${label} should not be empty`);
}

function filledList(values: readonly string[], label: string): void {
  assert.ok(values.length > 0, `${label} should not be empty`);
  values.forEach((value, index) => filled(value, `${label}[${index}]`));
}

function runConversation(station: OsceStation, mode: OsceMode): OsceState {
  const honest = station.curveball.responseCardIds.find(
    (id) =>
      station.cards.find((card) => card.id === id)?.curveballResponseKind === "honest_empathic",
  )!;
  let state = enterRoom(createInitialOsceState(station, mode, 2026), station);
  for (const step of station.modelRun) {
    if (state.phase !== "room") break;
    if (state.curveball.status === "pending" && step.cardId !== honest) {
      state = selectOsceCard(state, station, honest);
    }
    if (state.completedActions.some((action) => action.cardId === step.cardId)) continue;
    if (
      station.curveball.responseCardIds.includes(step.cardId) &&
      state.curveball.status !== "pending"
    ) {
      continue;
    }
    if (!getAvailableCards(state, station).some((card) => card.id === step.cardId)) continue;
    state = selectOsceCard(state, station, step.cardId);
  }
  if (state.phase === "room" && state.curveball.status === "pending") {
    state = selectOsceCard(state, station, honest);
  }
  if (state.phase === "room") state = endConsultation(state, station);
  for (const question of station.examinerQuestions) {
    if (state.phase !== "examiner_questions") break;
    state = answerExaminerQuestion(
      state,
      station,
      question.id,
      question.options.filter((option) => option.correct).map((option) => option.id),
    );
  }
  return state;
}

function runTask(station: OsceTaskStation, mode: OsceMode): TaskState {
  let state = startTask(createTaskState(station, mode, "guided", 2026), station);
  for (const item of station.rubric.items) {
    state = answerTaskItem(
      state,
      station,
      item.id,
      item.guided.options.filter((option) => option.correct).map((option) => option.id),
    );
  }
  state = finishTask(state, station);
  for (const question of station.examinerQuestions) {
    state = answerTaskViva(
      state,
      station,
      question.id,
      question.options.filter((option) => option.correct).map((option) => option.id),
    );
  }
  return state;
}

test("each station type meets its minimum station count", () => {
  for (const type of OSCE_STATION_TYPES) {
    const count = scenariosOfType(type).length;
    assert.ok(
      count >= REQUIRED_COUNTS[type],
      `${type} has ${count} stations; at least ${REQUIRED_COUNTS[type]} are required`,
    );
  }
  assert.equal(OSCE_SCENARIOS.length, OSCE_STATIONS.length + OSCE_TASK_STATIONS.length);
});

test("station IDs are unique, stable in form and match their type", () => {
  const seen = new Set<string>();
  for (const station of OSCE_SCENARIOS) {
    assert.ok(!seen.has(station.id), `duplicate station ID ${station.id}`);
    seen.add(station.id);
    const match = /^osce_([a-z]+)_(\d{3})$/.exec(station.id);
    assert.ok(match, `${station.id} should look like osce_<type>_<nnn>`);
    assert.equal(
      match[1],
      ID_PREFIX[station.type],
      `${station.id} prefix should match ${station.type}`,
    );
    assert.equal(findOsceStation(station.id), station, `${station.id} should open by ID`);
  }
});

test("titles are unique and named adult patients are not reused across stations", () => {
  const titles = new Map<string, string>();
  const people = new Map<string, string>();
  for (const station of OSCE_SCENARIOS) {
    const title = station.title.trim().toLowerCase();
    assert.ok(!titles.has(title), `${station.id} repeats the title of ${titles.get(title)}`);
    titles.set(title, station.id);

    const text =
      station.kind === "conversation"
        ? `${station.patient.name} ${station.candidateInstructions}`
        : station.candidateInstructions;
    const names = new Set([...text.matchAll(ADULT_NAME)].map((found) => found[1]!));
    for (const name of names) {
      const owner = people.get(name);
      assert.ok(
        !owner || owner === station.id,
        `${name} appears in both ${owner} and ${station.id}`,
      );
      people.set(name, station.id);
    }
  }
});

test("every station has its door note, task, objectives and debrief content", () => {
  for (const station of OSCE_SCENARIOS) {
    const at = station.id;
    filled(station.title, `${at}.title`);
    filled(station.setting, `${at}.setting`);
    filled(station.scenario.summary, `${at}.scenario.summary`);
    filled(station.scenario.specialty, `${at}.scenario.specialty`);
    filledList(station.scenario.objectives, `${at}.scenario.objectives`);
    filled(station.candidateInstructions, `${at}.candidateInstructions`);
    filled(station.stationTask, `${at}.stationTask`);
    assert.equal(station.examinerQuestions.length, 3, `${at} should have three viva questions`);
    for (const question of station.examinerQuestions) {
      filled(question.prompt, `${at}.${question.id}.prompt`);
      filled(question.explanation, `${at}.${question.id}.explanation`);
      assert.ok(
        question.options.some((option) => option.correct),
        `${at}.${question.id} answer`,
      );
    }

    if (station.kind === "conversation") {
      filled(station.examinerNote, `${at}.examinerNote`);
      filled(station.patient.name, `${at}.patient.name`);
      filled(station.clinicalInterpretation.intendedDiagnosis, `${at}.intendedDiagnosis`);
      filledList(station.clinicalInterpretation.safetyPriorities, `${at}.safetyPriorities`);
      assert.ok(station.criticalFails.length > 0, `${at} should define critical fails`);
      assert.ok(
        station.checklist.some((item) => item.criticalFailIfMissing) ||
          station.criticalFails.some((fail) => fail.trigger !== "action"),
        `${at} should mark at least one critical omission`,
      );
      for (const item of station.checklist) {
        filled(item.label, `${at}.checklist.${item.id}.label`);
        filled(item.coachingLine, `${at}.checklist.${item.id}.coachingLine`);
      }
      for (const card of station.cards) {
        filledList(Object.values(card.replies), `${at}.cards.${card.id}.replies`);
      }
    } else {
      filled(station.clinicalTruth.diagnosis, `${at}.clinicalTruth.diagnosis`);
      filledList(station.clinicalTruth.keyFindings, `${at}.clinicalTruth.keyFindings`);
      filledList(station.clinicalTruth.safetyPriorities, `${at}.clinicalTruth.safetyPriorities`);
      for (const section of station.sections) {
        filled(section.teachingPoint, `${at}.sections.${section.id}.teachingPoint`);
        filled(section.hint, `${at}.sections.${section.id}.hint`);
      }
      for (const item of station.rubric.items) {
        filled(item.aiGuidance, `${at}.rubric.${item.id}.aiGuidance`);
        filled(item.guided.explanation, `${at}.rubric.${item.id}.explanation`);
      }
      assert.ok(
        station.rubric.items.some((item) => item.safetyCritical),
        `${at} should mark at least one safety-critical item`,
      );
      if (station.type === "handover") assert.ok(station.handoverFormat, `${at}.handoverFormat`);
    }
  }
});

test("materials reference real assets and well-formed results", () => {
  for (const station of OSCE_TASK_STATIONS) {
    for (const material of station.materials) {
      const at = `${station.id}.materials.${material.id}`;
      if (material.kind === "image") {
        assert.ok(material.src.startsWith("/"), `${at} should use a site-relative path`);
        const file = join(PUBLIC_DIR, material.src);
        assert.ok(existsSync(file), `${at} points to a missing file: ${material.src}`);
        assert.ok(statSync(file).size > 1024, `${at} file looks empty`);
        filled(material.altText, `${at}.altText`);
        filled(material.attribution, `${at}.attribution`);
        assert.match(material.sourceUrl, /^https:\/\//, `${at}.sourceUrl`);
      }
      if (material.kind === "ecg") {
        assert.ok(
          (ECG_PRESETS as readonly string[]).includes(material.ecg.preset),
          `${at} uses unknown ECG preset ${material.ecg.preset}`,
        );
        const rate = material.ecg.heartRate;
        assert.ok(rate === undefined || (rate >= 20 && rate <= 250), `${at} heart rate ${rate}`);
      }
      if (material.kind === "lab_table") {
        const parameters = material.rows.map((row) => row.parameter);
        assert.equal(new Set(parameters).size, parameters.length, `${at} repeats a parameter`);
        for (const row of material.rows) filled(row.result, `${at}.${row.parameter}.result`);
      }
    }
  }
});

test("every conversation station completes, scores and debriefs in all modes", () => {
  for (const station of OSCE_STATIONS) {
    assert.deepEqual(supportedFormats(station), ["guided", "free_form", "voice"]);
    for (const mode of OSCE_MODES) {
      const state = runConversation(station, mode);
      const at = `${station.id} (${mode})`;
      assert.equal(state.status, "complete", `${at} should complete`);
      assert.deepEqual(state.criticalFailIds, [], `${at} model run should be safe`);
      const marks = evaluateConversationAttempt(state, station);
      assert.ok(marks.percent >= 70, `${at} model run scored ${marks.percent}%`);
      assert.ok(marks.percent <= 100, `${at} scored over 100%`);
      assert.equal(marks.viva.answered, 3, `${at} viva`);
      const debrief = createOsceDebrief(state, station);
      assert.equal(debrief.checklistDomains.length, station.rubricDomains.length, at);
      assert.equal(debrief.examinerQuestions.length, 3, at);
      assert.equal(debrief.modelRun.length, station.modelRun.length, at);
    }
  }
});

test("every task station completes, scores, replays and debriefs in all modes", () => {
  for (const station of OSCE_TASK_STATIONS) {
    assert.deepEqual(supportedFormats(station), ["guided", "free_form"]);
    for (const mode of OSCE_MODES) {
      const state = runTask(station, mode);
      const at = `${station.id} (${mode})`;
      assert.equal(state.phase, "debrief", `${at} should reach the debrief`);
      const marks = evaluateTaskAttempt(state, station);
      assert.equal(marks.percent, 100, `${at} perfect run`);
      assert.deepEqual(marks.safetyFlags, [], `${at} perfect run should be safe`);
      for (const criterion of station.rubric.criteria) {
        assert.ok(
          marks.criteria.some((entry) => entry.id === criterion.id),
          `${at} marksheet is missing ${criterion.id}`,
        );
      }
      const replayed = replayTaskAttempt(state, station, {
        evaluation: null,
        vivaGrades: new Map(),
      });
      assert.equal(evaluateTaskAttempt(replayed, station).marksAwarded, marks.marksAwarded, at);
    }
  }
});

test("every unsafe Guided option raises a safety flag", () => {
  for (const station of OSCE_TASK_STATIONS) {
    for (const item of station.rubric.items) {
      for (const option of item.guided.options.filter((entry) => entry.unsafe)) {
        let state = startTask(createTaskState(station, "practice", "guided", 5), station);
        state = answerTaskItem(state, station, item.id, [option.id]);
        state = finishTask(state, station);
        const marks = evaluateTaskAttempt(state, station);
        assert.ok(
          marks.safetyFlags.some((flag) => flag.kind === "unsafe_action"),
          `${station.id}.${item.id}.${option.id} should be flagged as unsafe`,
        );
      }
    }
  }
});

let failed = 0;
for (const entry of tests) {
  try {
    entry.run();
    console.log(`✓ ${entry.name}`);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${entry.name}`);
    console.error(error instanceof Error ? error.message : error);
  }
}
if (failed) {
  console.error(`${failed}/${tests.length} OSCE library tests failed.`);
  process.exit(1);
}
console.log(`${tests.length}/${tests.length} OSCE library tests passed.`);
