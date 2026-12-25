import * as assert from "node:assert/strict";
import {
  CATALOGUE_ENTRIES,
  ECG_ID,
  EXAM_COMPONENTS,
  EXAM_SYSTEMS,
  HISTORY_DOMAINS,
  INVESTIGATIONS,
  INVESTIGATION_CATEGORIES,
  KIND_CATEGORY,
  appliesToPatient,
  catalogueEntry,
  searchInvestigations,
} from "../src/features/case-challenge/catalogue/index.js";
import { SEED_CASES } from "../src/features/case-challenge/cases/index.js";
import { verifyCaseCompletion } from "../src/features/case-challenge/completion.js";
import { workbenchLayout } from "../src/features/case-challenge/workbench-layout.js";
import { encounterLog } from "../src/features/case-challenge/encounter-log.js";
import { createDebrief } from "../src/features/case-challenge/debrief.js";
import { encounterFitsCase } from "../src/features/case-challenge/encounter-validity.js";
import {
  addToDifferential,
  applyAction,
  beginCase,
  commitCase,
  createInitialState,
  elapseTime,
  getCommitReadiness,
  openCommit,
  performItems,
  replayEncounter,
  type GameState,
} from "../src/features/case-challenge/engine.js";
import {
  ANALYTES,
  ANALYTE_IDS,
  analyteForRow,
  analyteRange,
  parseResultNumber,
  rowForValue,
} from "../src/features/case-challenge/results/analytes.js";
import { CONDITIONS, CONDITION_IDS } from "../src/features/case-challenge/results/conditions.js";
import {
  isLowValueTest,
  sensibleTests,
  unknownRelevantTests,
} from "../src/features/case-challenge/results/relevance.js";
import {
  analyteReader,
  completeLabs,
  resolveEntry,
} from "../src/features/case-challenge/results/resolve.js";
import type { CaseAction, LabRow, MedicalCase } from "../src/features/case-challenge/schema.js";
import { assessStabilityAlert } from "../src/features/case-challenge/stability.js";
import { validateCase } from "../src/features/case-challenge/validator.js";
import {
  actionIndex,
  countDone,
  diagnosisChoices,
  doneItemIds,
  entryActions,
  mergeFindings,
  planSteps,
  planTotals,
  unfiledItems,
  workbenchItem,
} from "../src/features/case-challenge/workbench.js";

const tests: Array<{ name: string; run: () => void }> = [];
const test = (name: string, run: () => void) => tests.push({ name, run });

const [pe, dissection, dka, ectopic] = SEED_CASES as unknown as [
  MedicalCase,
  MedicalCase,
  MedicalCase,
  MedicalCase,
];

const started = (definition: MedicalCase) => beginCase(createInitialState(definition), definition);
const perform = (state: GameState, definition: MedicalCase, ...ids: string[]) =>
  performItems(state, definition, ids).state;
const treat = (state: GameState, definition: MedicalCase, ...ids: string[]) =>
  ids.reduce((current, id) => applyAction(current, definition, id), state);
const resultOf = (state: GameState, id: string) => {
  const entry = state.completedActions.find((item) => item.actionId === id || item.entryId === id);
  assert.ok(entry?.result, `${id} has no result`);
  return entry.result;
};
const momentOf = (state: GameState) => ({
  vitals: state.vitals,
  appliedDeteriorationRuleIds: state.appliedDeteriorationRuleIds,
  completed: new Set(state.completedActions.map((entry) => entry.actionId)),
});

/** The patient on arrival and just after each deterioration they can survive to. */
function stages(definition: MedicalCase): GameState[] {
  const start = started(definition);
  const loss = Math.min(...definition.deteriorationRules.map((rule) => rule.lossAtMinute ?? 999));
  const minutes = [...new Set(definition.deteriorationRules.map((rule) => rule.ifNotDoneBy))];
  return [
    start,
    ...minutes
      .filter((minute) => minute < loss)
      .map((minute) => elapseTime(start, definition, minute)),
  ];
}

/* ------------------------------------------------------------- Catalogue */

test("every catalogue entry has a unique dotted id and says what it is", () => {
  const ids = CATALOGUE_ENTRIES.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const entry of CATALOGUE_ENTRIES) {
    assert.match(entry.id, /^(hx|ex|ix)\.[a-z0-9_.]+$/, entry.id);
    assert.ok(entry.label.trim() && entry.detail.trim(), entry.id);
    assert.ok(entry.detail.length <= 62, `${entry.id}: "${entry.detail}" is too long for a row`);
    assert.ok(entry.minutes >= 1 && entry.cost >= 0, entry.id);
  }
  assert.ok(INVESTIGATIONS.length >= 120);
});

test("labels are unique within each workbench", () => {
  for (const list of [HISTORY_DOMAINS, INVESTIGATIONS]) {
    const labels = list.map((entry) => entry.label.toLowerCase());
    assert.equal(new Set(labels).size, labels.length);
  }
  for (const system of EXAM_SYSTEMS) {
    const parts = EXAM_COMPONENTS.filter((component) => component.system === system.id);
    assert.ok(parts.length > 0, system.id);
    const sum = parts.reduce((minutes, part) => minutes + part.minutes, 0);
    assert.ok(system.fullMinutes <= sum, `${system.id}: a full examination saves no time`);
  }
});

test("every investigation reports something and sits in a known category", () => {
  const categories = new Set(INVESTIGATION_CATEGORIES.map((category) => category.id));
  for (const entry of INVESTIGATIONS) {
    assert.ok(categories.has(entry.category), entry.id);
    assert.ok(entry.id === ECG_ID || entry.report || entry.analytes?.length, entry.id);
    for (const id of entry.analytes ?? []) assert.ok(ANALYTES[id], `${entry.id}: ${id}`);
  }
});

test("search finds every test by name, and by the abbreviations students use", () => {
  for (const entry of INVESTIGATIONS) {
    assert.equal(searchInvestigations(entry.label)[0]?.id, entry.id, entry.label);
    for (const alias of entry.aliases) {
      assert.ok(
        searchInvestigations(alias).some((found) => found.id === entry.id),
        `${alias} does not find ${entry.id}`,
      );
    }
  }
  for (const [query, id] of [
    ["fbc", "ix.fbc"],
    ["U&E", "ix.ue"],
    ["ue", "ix.ue"],
    ["hcg", "ix.hcg"],
    ["bhcg", "ix.hcg"],
    ["v/q", "ix.vq"],
    ["ctpa", "ix.ctpa"],
    ["LP", "ix.lumbar_puncture"],
    ["ekg", "ix.ecg"],
    ["chest x", "ix.cxr"],
  ] as const) {
    assert.equal(searchInvestigations(query)[0]?.id, id, query);
  }
  assert.deepEqual(searchInvestigations("   "), []);
  assert.deepEqual(searchInvestigations("zzzz"), []);
});

/* ----------------------------------------------------------- Lab results */

test("healthy values are unflagged for children and adults of either sex", () => {
  for (const patient of [
    { age: 6, sex: "Male" },
    { age: 34, sex: "Female" },
    { age: 71, sex: "Male" },
  ]) {
    const healthy: MedicalCase = {
      ...pe,
      id: `healthy-${patient.age}`,
      patient: { ...pe.patient, ...patient },
      actions: [],
      clinicalProfile: { conditions: [] },
      vitalsTimeline: [{ tMinute: 0, hr: 72, bp: "122/78", rr: 15, spo2: 99, temp: 36.8 }],
    };
    const read = analyteReader(healthy, momentOf(createInitialState(healthy)));
    for (const id of ANALYTE_IDS) {
      const row = rowForValue(id, read(id), patient);
      assert.equal(row.flag, "normal", `${patient.age}${patient.sex} ${id}: ${row.result}`);
    }
  }
});

test("one-sided ranges say where healthy values sit", () => {
  for (const id of ANALYTE_IDS) {
    const analyte = ANALYTES[id];
    if (analyte.kind !== "number") continue;
    const [low, high] = analyteRange(analyte, { age: 40, sex: "Female" });
    assert.ok((low !== null && high !== null) || analyte.typical, id);
  }
});

test("reads authored rows by name, without mistaking a dipstick for a blood level", () => {
  const row = (name: string, result: string) => ({ test: name, result });
  assert.equal(analyteForRow(row("High-sensitivity troponin", "42 ng/L")), "troponin");
  assert.equal(analyteForRow(row("Serum β-hCG", "4,820 IU/L")), "hcg");
  assert.equal(analyteForRow(row("PaO₂", "7.4 kPa")), "pao2");
  assert.equal(analyteForRow(row("Glucose", "4+")), null);
  assert.equal(analyteForRow(row("Glucose", "4+"), ["urine_glucose"]), "urine_glucose");
  assert.equal(
    analyteForRow(row("Leucocytes / nitrites", "Negative"), ["urine_leucocytes"]),
    "urine_leucocytes",
  );
  assert.equal(analyteForRow(row("Something new", "12")), null);
  assert.equal(parseResultNumber("3,480 ng/mL FEU"), 3480);
});

test("conditions only change results that exist", () => {
  for (const id of CONDITION_IDS) {
    const { reports, exam, labs } = CONDITIONS[id];
    for (const report of Object.keys(reports ?? {})) {
      const entry = catalogueEntry(report);
      assert.ok(entry?.kind === "investigation" && entry.report, `${id}: ${report}`);
    }
    for (const component of Object.keys(exam ?? {})) {
      assert.equal(catalogueEntry(component)?.kind, "examination", `${id}: ${component}`);
    }
    for (const analyte of Object.keys(labs ?? {})) assert.ok(analyte in ANALYTES, analyte);
  }
  assert.deepEqual(unknownRelevantTests(), []);
});

/* ------------------------------------------------------- Results in cases */

test("every test and examination gives a repeatable result at every stage of every case", () => {
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    for (const state of stages(definition)) {
      const moment = momentOf(state);
      for (const entry of CATALOGUE_ENTRIES) {
        const result = resolveEntry(entry, definition, moment);
        const where = `${definition.title}, minute ${state.timeMinute}, ${entry.id}`;
        assert.deepEqual(resolveEntry(entry, definition, moment), result, where);
        assert.ok(result.content.trim(), where);
        assert.doesNotMatch(result.content, /[{}]|undefined|NaN/, where);
        for (const row of result.labs ?? []) {
          assert.doesNotMatch(row.result, /undefined|NaN|Infinity|null/, where);
        }
      }
    }
  }
});

test("generated panels agree with every value the case writes", () => {
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    for (const state of stages(definition)) {
      const read = analyteReader(definition, momentOf(state));
      for (const action of definition.actions) {
        const entry = catalogueEntry(action.entry);
        if (entry?.kind !== "investigation" || action.variants?.length) continue;
        for (const row of action.result.labs ?? []) {
          const id = analyteForRow(row, entry.analytes);
          assert.ok(id, `${definition.title}: ${row.test} is not in the catalogue`);
          if (ANALYTES[id].kind === "text") continue;
          assert.equal(read(id), parseResultNumber(row.result), `${definition.title}: ${row.test}`);
        }
      }
    }
  }
});

test("a potassium written on one test is the potassium on every other", () => {
  let state = treat(started(dka), dka, "start_iv_fluids");
  state = perform(state, dka, "ix.vbg", "ix.ue", "ix.abg");
  const potassium = (id: string) =>
    resultOf(state, id).labs?.find((row) => row.test === "Potassium")?.result;
  assert.equal(potassium("ix.vbg"), "5.4 mmol/L");
  assert.equal(potassium("ix.ue"), "5.4 mmol/L");
  assert.equal(potassium("ix.abg"), "5.4 mmol/L");
});

test("results the case did not write follow the patient", () => {
  // Breathing and oxygen drive the gas; blood pressure drives the lactate.
  const [arrival, worse] = stages(ectopic) as [GameState, GameState];
  const lactate = (state: GameState) =>
    analyteReader({ ...ectopic, actions: [] }, momentOf(state))("lactate") as number;
  assert.ok(lactate(worse) > lactate(arrival) + 0.8);
  const gas = (spo2: number) =>
    analyteReader(
      { ...pe, actions: [] },
      {
        ...momentOf(createInitialState(pe)),
        vitals: { ...createInitialState(pe).vitals, spo2 },
      },
    )("pao2") as number;
  assert.ok(gas(97) > 11 && gas(91) < 8.7 && gas(91) > 7.3 && gas(84) < 7);

  // A condition that starts with a deterioration appears only after it.
  const echo = catalogueEntry("ix.echo")!;
  const [before, after] = stages(pe) as [GameState, GameState];
  assert.match(resolveEntry(echo, pe, momentOf(before)).content, /Normal chamber size/);
  assert.match(resolveEntry(echo, pe, momentOf(after)).content, /right ventricle is dilated/i);
});

test("a result written by the case always wins", () => {
  const state = perform(started(pe), pe, "ix.cxr");
  const written = pe.actions.find((action) => action.id === "order_cxr")!;
  assert.equal(resultOf(state, "ix.cxr").content, written.result.content);
  assert.equal(resultOf(state, "ix.cxr").assetId, written.result.assetId);
  assert.equal(state.completedActions[0]?.actionId, "order_cxr");
  assert.equal(state.completedActions[0]?.entryId, "ix.cxr");
});

test("a written panel shows the same rows as a generated one", () => {
  const reported = (id: string) => {
    const entry = catalogueEntry(id);
    return entry?.kind === "investigation" ? (entry.analytes ?? []) : [];
  };
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    for (const action of definition.actions) {
      if (!action.result.labs || !action.entry) continue;
      const moment = momentOf(started(definition));
      const { labs } = completeLabs(action.result, action.entry, definition, moment);
      assert.deepEqual(
        labs?.map((row) => analyteForRow(row, reported(action.entry!))),
        [...reported(action.entry)],
        `${definition.title}: ${action.id}`,
      );
    }
  }
  // An unknown row might be a missing one by another name: leave the panel alone.
  const odd: LabRow[] = [{ test: "Mystery marker", result: "3", flag: "normal" }];
  const result = { type: "lab_table" as const, content: "", labs: odd };
  assert.deepEqual(completeLabs(result, "ix.fbc", pe, momentOf(started(pe))), result);
});

/* --------------------------------------------------- History and examination */

test("silence is 'not documented', which is never a negative", () => {
  const state = perform(started(pe), pe, "hx.immunisation");
  const result = resultOf(state, "hx.immunisation");
  assert.deepEqual(
    result.findings?.map(({ label, status }) => [label, status]),
    [
      ["Routine vaccines", "undocumented"],
      ["Recent vaccines", "undocumented"],
    ],
  );
  assert.equal(state.timeMinute, 1);
  assert.equal(state.discoveredEvidence.length, 0);
  assert.ok(doneItemIds(state.completedActions, pe).has("hx.immunisation"));
});

test("a partly written domain lists what is missing after what is known", () => {
  const entry = catalogueEntry("hx.menstrual");
  const written = ectopic.actions.find((action) => action.id === "ask_menstrual_history")!;
  const merged = mergeFindings(entry, written.result.findings ?? []);
  assert.deepEqual(
    merged.map(({ label, status }) => [label, status ?? "present"]),
    [
      ["Last menstrual period", "present"],
      ["Cycle", "present"],
      ["Abnormal bleeding", "undocumented"],
    ],
  );
});

test("what cannot apply takes no time, costs nothing and is not penalised", () => {
  const state = perform(started(dka), dka, "hx.menstrual", "ix.urine_hcg", "ex.pelvic.bimanual");
  assert.equal(state.timeMinute, 0);
  assert.equal(state.moneySpent, 0);
  assert.deepEqual(state.unnecessaryActionIds, []);
  for (const id of ["hx.menstrual", "ix.urine_hcg", "ex.pelvic.bimanual"]) {
    assert.equal(resultOf(state, id).findings?.[0]?.status, "not_applicable", id);
  }
  assert.equal(appliesToPatient(catalogueEntry("hx.feeding")!, { age: 2, sex: "Male" }), true);
  assert.equal(appliesToPatient(catalogueEntry("hx.feeding")!, { age: 34, sex: "Male" }), false);
});

test("one domain reveals everything filed under it, as one entry in the history", () => {
  const before = started(pe).timeline.length;
  const state = perform(started(pe), pe, "hx.associated_symptoms");
  assert.equal(state.timeMinute, 1);
  assert.deepEqual(
    state.completedActions.map((entry) => entry.actionId),
    entryActions(pe, "hx.associated_symptoms").map((action) => action.id),
  );
  const added = state.timeline.slice(before).filter((event) => event.type === "action");
  assert.equal(added.length, 1);
  assert.equal(added[0]?.title, "Associated symptoms");
  assert.equal(added[0]?.entryId, "hx.associated_symptoms");
  assert.throws(() => performItems(state, pe, ["hx.associated_symptoms"]), /completed twice/);
});

test("finishes a domain that an older save had only started", () => {
  const legacy = applyAction(started(pe), pe, "ask_cough_fever");
  assert.equal(doneItemIds(legacy.completedActions, pe).has("hx.associated_symptoms"), false);
  const state = perform(legacy, pe, "hx.associated_symptoms");
  assert.equal(
    state.completedActions.filter((entry) => entry.actionId === "ask_cough_fever").length,
    1,
  );
  assert.ok(doneItemIds(state.completedActions, pe).has("hx.associated_symptoms"));
});

test("a full examination is quicker than its parts and reads the patient as they are", () => {
  const parts = EXAM_COMPONENTS.filter((component) => component.system === "respiratory");
  const ids = parts.map((component) => component.id);
  const state = perform(started(pe), pe, ...ids);
  assert.equal(state.timeMinute, 3);
  assert.equal(state.completedActions.length, 4);
  assert.match(resultOf(state, "ex.respiratory.inspection").content, /26\/min/);
  assert.match(resultOf(state, "ex.respiratory.auscultation").content, /clear without focal/);
  assert.equal(countDone(state.completedActions, pe, "examination"), 4);
});

/* ---------------------------------------------------------------- Orders */

test("bloods share one wait, and bedside tests come first", () => {
  const ids = ["ix.cxr", "ix.fbc", "ix.hcg", "ix.ecg", "ix.ue", "ix.capillary_glucose"];
  const steps = planSteps(ectopic, ids);
  assert.deepEqual(
    steps.map((step) => step.itemIds),
    [["ix.capillary_glucose"], ["ix.ecg"], ["ix.fbc", "ix.hcg", "ix.ue"], ["ix.cxr"]],
  );
  assert.deepEqual(
    steps.map((step) => step.minutes),
    [1, 3, 8, 4],
  );
  const { minutes, cost } = planTotals(steps);
  assert.equal(minutes, 16);
  const treated = treat(started(ectopic), ectopic, "start_fluid_resuscitation", "call_gynaecology");
  const run = performItems(treated, ectopic, ids);
  assert.deepEqual(run.heldIds, []);
  assert.equal(run.state.timeMinute - treated.timeMinute, minutes);
  assert.equal(run.state.moneySpent - treated.moneySpent, cost);
});

test("holds the rest of an order when the patient deteriorates", () => {
  const run = performItems(started(pe), pe, ["ix.ecg", "ix.fbc", "ix.cxr", "ix.ctpa"]);
  assert.equal(run.state.status, "active");
  assert.equal(run.state.timeMinute, 9);
  assert.deepEqual(run.heldIds, ["ix.cxr", "ix.ctpa"]);
  assert.ok(run.state.appliedDeteriorationRuleIds.includes("pe_no_oxygen"));
  assert.equal(run.state.timeline.at(-1)?.title, "Remaining tests on hold");
  // The bloods were read after she got worse, not as she was when they were ordered.
  assert.match(
    resultOf(run.state, "ix.fbc")
      .labs?.map((row) => row.result)
      .join() ?? "",
    /8\.6/,
  );
  const next = performItems(treat(run.state, pe, "give_oxygen"), pe, run.heldIds);
  assert.deepEqual(next.heldIds, []);
});

test("an order can still lose the patient, and says what was interrupted", () => {
  const { state, heldIds } = performItems(started(pe), pe, ["ix.ctpa"]);
  assert.equal(state.outcome, "patient_lost");
  assert.deepEqual(heldIds, []);
  assert.match(state.timeline.at(-1)?.title ?? "", /CT pulmonary angiogram was interrupted/);
});

test("rejects a choice the case does not have", () => {
  assert.throws(() => performItems(started(pe), pe, ["ix.nothing"]), /Unknown choice/);
  assert.throws(() => performItems(started(pe), pe, []), /completed twice/);
});

/* ---------------------------------------------------------- No giveaways */

test("what a workbench shows never depends on the case", () => {
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    for (const entry of CATALOGUE_ENTRIES) {
      const item = workbenchItem(definition, entry.id)!;
      const { label, detail, minutes, cost } = item;
      assert.deepEqual(
        { label, detail, minutes, cost },
        { label: entry.label, detail: entry.detail, minutes: entry.minutes, cost: entry.cost },
      );
      assert.equal("clueTier" in item, false);
    }
    for (const kind of ["history", "examination", "investigation"] as const) {
      assert.deepEqual(unfiledItems(definition, kind), [], definition.title);
    }
  }
});

test("every finding joins the evidence list, important or not", () => {
  const state = perform(
    started(pe),
    pe,
    "hx.drugs",
    "hx.social",
    "ix.lft",
    "ex.abdominal.palpation",
  );
  const evidence = state.discoveredEvidence.map((record) => record.actionId);
  assert.deepEqual(evidence, [
    "ask_medications",
    "ask_social_history",
    "ex.abdominal.palpation",
    "ix.lft",
  ]);
});

/* ---------------------------------------------------------- The four cases */

test("the seed cases match the catalogue they are filed under", () => {
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    assert.ok(definition.clinicalProfile?.conditions.length, definition.title);
    for (const action of definition.actions) {
      if (action.category === "treat") continue;
      const entry = catalogueEntry(action.entry);
      const where = `${definition.title}: ${action.id}`;
      assert.ok(entry, where);
      assert.equal(KIND_CATEGORY[entry.kind], action.category, where);
      assert.equal(action.timeCostMin, entry.minutes, where);
      assert.equal(action.moneyCost, entry.cost, where);
      assert.ok(appliesToPatient(entry, definition.patient), where);
      if (entry.kind === "history") assert.ok(action.result.findings?.length, where);
    }
  }
});

test("two actions under one entry never contradict each other's findings", () => {
  for (const definition of SEED_CASES as readonly MedicalCase[]) {
    for (const entry of CATALOGUE_ENTRIES) {
      const labels = entryActions(definition, entry.id).flatMap((action) =>
        (action.result.findings ?? []).map((finding) => finding.label.toLowerCase()),
      );
      assert.equal(new Set(labels).size, labels.length, `${definition.title}: ${entry.id}`);
    }
  }
});

test("each case can be won through the workbenches", () => {
  const plays: Array<[MedicalCase, string[], string[], string[]]> = [
    [
      pe,
      ["give_oxygen", "start_monitoring", "gain_iv_access"],
      ["hx.travel_exposure", "hx.drugs", "ex.vascular.calves", "ix.vq"],
      ["start_anticoagulation"],
    ],
    [
      dissection,
      ["start_monitoring", "gain_iv_access", "give_beta_blocker", "give_opioid_analgesia"],
      ["ex.cardiovascular.both_arm_bp"],
      ["call_cardiothoracic_surgery"],
    ],
    [
      dka,
      ["start_monitoring", "gain_iv_access", "start_iv_fluids"],
      ["ix.capillary_glucose", "ix.capillary_ketones", "ix.abg"],
      ["replace_potassium", "start_insulin_infusion"],
    ],
    [
      ectopic,
      ["start_monitoring", "gain_iv_access", "start_fluid_resuscitation"],
      ["ix.us_pelvis"],
      ["call_gynaecology", "transfuse_blood"],
    ],
  ];
  for (const [definition, first, choices, then] of plays) {
    let state = treat(started(definition), definition, ...first);
    const run = performItems(state, definition, choices);
    assert.deepEqual(run.heldIds, [], definition.title);
    state = treat(run.state, definition, ...then);
    assert.deepEqual(state.harmfulActionIds, [], definition.title);
    assert.deepEqual(state.unnecessaryActionIds, [], definition.title);
    state = addToDifferential(state, definition, definition.solution.diagnosisId, 90);
    if (choices.some((id) => id.startsWith("ix."))) {
      assert.equal(getCommitReadiness(state, definition).ready, true, definition.title);
    }
    state = commitCase(openCommit(state, definition), definition, {
      diagnosisId: definition.solution.diagnosisId,
      treatmentIds: definition.solution.keyTreatment,
    });
    assert.equal(state.outcome, "diagnosed", definition.title);
    assert.equal(state.score.treatment, 0, definition.title);
    assert.deepEqual(verifyCaseCompletion(state, definition), { ok: true }, definition.title);
  }
});

/* --------------------------------------------------------------- Scoring */

test("only tests that add nothing cost points", () => {
  const treated = treat(started(pe), pe, "give_oxygen", "start_monitoring");
  const sensible = perform(treated, pe, "ix.ue", "ix.lft", "ix.nt_probnp", "ix.coagulation");
  assert.deepEqual(sensible.unnecessaryActionIds, []);
  const wasteful = perform(sensible, pe, "ix.mri_brain", "ix.us_abdomen");
  assert.deepEqual(wasteful.unnecessaryActionIds, ["order_abdominal_ultrasound", "ix.mri_brain"]);
  assert.equal(wasteful.score.unnecessaryTests, 2 * pe.scoring.perUnnecessaryTest);
});

test("baseline tests and pregnancy tests are always reasonable", () => {
  const headache: MedicalCase = {
    ...pe,
    differential: [{ id: "x", label: "Unlisted problem", isCorrect: true, isTempting: false }],
    solution: { ...pe.solution, diagnosis: "Unlisted problem" },
    clinicalProfile: { conditions: [] },
  };
  assert.deepEqual([...sensibleTests(headache)].sort(), ["ix.hcg", "ix.urine_hcg"]);
  for (const entry of INVESTIGATIONS.filter((item) => item.routine)) {
    assert.equal(isLowValueTest(entry, headache), false, entry.id);
  }
});

/* ------------------------------------------------------ What students see */

const layoutIds = (item: MedicalCase) => {
  const { history, examination, investigation } = workbenchLayout(item);
  return {
    history: history.flatMap((group) => group.items.map(({ id }) => id)),
    examination: examination.flatMap((system) => system.items.map(({ id }) => id)),
    investigation: investigation.flatMap((category) =>
      category.sections.flatMap((section) => section.items.map(({ id }) => id)),
    ),
  };
};

test("every case offers the whole investigation bank, once each", () => {
  for (const item of SEED_CASES) {
    const { investigation } = layoutIds(item);
    assert.deepEqual([...investigation].sort(), INVESTIGATIONS.map(({ id }) => id).sort());
  }
});

test("everything a case has written can be reached from its workbenches", () => {
  for (const item of SEED_CASES) {
    const layout = layoutIds(item);
    const offered = new Set([...layout.history, ...layout.examination, ...layout.investigation]);
    for (const action of item.actions) {
      if (action.category === "treat") continue;
      assert.ok(offered.has(action.entry ?? action.id), `${item.id} ${action.id}`);
    }
  }
});

test("the layout depends on specialty, age and sex, never on what a case has written", () => {
  for (const item of SEED_CASES) {
    assert.deepEqual(workbenchLayout(item), workbenchLayout({ ...item, actions: [] }), item.id);
  }
  const man = { ...pe.patient, sex: "Male" };
  assert.ok(layoutIds(pe).history.includes("hx.menstrual"));
  assert.ok(!layoutIds({ ...pe, patient: man, actions: [] }).history.includes("hx.menstrual"));
  const gynae = { ...pe, specialty: ["Obstetrics & Gynaecology"], patient: man, actions: [] };
  assert.ok(layoutIds(gynae).history.includes("hx.menstrual"), "a specialty adds its own topics");
  const child = { ...pe, patient: { ...pe.patient, age: 4 }, actions: [] };
  assert.ok(layoutIds(child).history.includes("hx.feeding"));
  assert.ok(layoutIds(child).examination.some((id) => id.startsWith("ex.child.")));
});

test("actions with no catalogue entry are listed under Other", () => {
  const draft: MedicalCase = {
    ...pe,
    actions: pe.actions.map(({ entry: _entry, ...action }) => action),
  };
  const layout = workbenchLayout(draft);
  assert.equal(layout.history.at(-1)?.label, "Other");
  assert.equal(layout.examination.at(-1)?.label, "Other");
  assert.equal(layout.investigation.at(-1)?.label, "Other");
});

test("the log gives one entry per choice, with silence kept apart from negatives", () => {
  let state = perform(started(pe), pe, "hx.associated_symptoms", "hx.pain", "hx.immunisation");
  state = perform(state, pe, "ix.urine_hcg", "ix.psa");
  const log = encounterLog(state, pe);
  assert.deepEqual(
    log.map(({ id }) => id),
    ["hx.associated_symptoms", "hx.pain", "hx.immunisation", "ix.urine_hcg", "ix.psa"],
  );
  const [symptoms, pain, vaccines, , psa] = log;
  assert.equal(symptoms?.results.length, 3, "three findings, one entry");
  assert.ok(
    symptoms?.findings.some(({ label, status }) => label === "Fever" && status === "absent"),
  );
  assert.deepEqual(pain?.undocumented, []);
  assert.deepEqual(vaccines?.findings, []);
  assert.ok((vaccines?.undocumented.length ?? 0) > 0);
  assert.equal(vaccines?.notApplicable, false);
  assert.equal(psa?.notApplicable, true);
});

/* --------------------------------------------------------------- Debrief */

test("the debrief judges each test and says where missed findings were", () => {
  let state = perform(started(pe), pe, "hx.drugs", "hx.immunisation", "ex.vascular.calves");
  state = treat(state, pe, "give_oxygen", "start_monitoring");
  state = perform(state, pe, "ix.d_dimer", "ix.ecg", "ix.lft", "ix.urine_hcg", "ix.mri_joint");
  state = commitCase(openCommit(state, pe), pe, {
    diagnosisId: "pulmonary_embolism",
    treatmentIds: [],
  });
  const debrief = createDebrief(state, pe);
  assert.deepEqual(
    debrief.tests.map(({ id, verdict }) => [id, verdict]),
    [
      ["ix.urine_hcg", "reasonable"],
      ["ix.ecg", "useful"],
      ["ix.d_dimer", "key"],
      ["ix.lft", "reasonable"],
      ["ix.mri_joint", "low_yield"],
    ],
  );
  assert.deepEqual(
    debrief.explored.map(({ id, isKeyClue, found }) => [id, isKeyClue, found !== ""]),
    [
      ["hx.drugs", true, true],
      ["hx.immunisation", false, false],
      ["ex.vascular.calves", true, true],
    ],
  );
  const travel = debrief.missedFindings.find((finding) => finding.actionId === "ask_travel");
  assert.equal(travel?.where, "History · Travel and exposures");
  assert.match(travel?.wouldShow ?? "", /Nine-hour flight/);
  assert.ok(!debrief.missedFindings.some((finding) => finding.actionId === "examine_legs"));
});

test("the debrief traces what delays and treatments did to the patient", () => {
  let state = perform(started(pe), pe, "ix.ecg", "ix.fbc");
  state = treat(state, pe, "give_oxygen");
  state = commitCase(openCommit(state, pe), pe, { diagnosisId: "pneumonia", treatmentIds: [] });
  const { consequences } = createDebrief(state, pe);
  assert.deepEqual(
    consequences.map(({ kind, minute }) => [kind, minute]),
    [
      ["deterioration", 8],
      ["deterioration", 8],
      ["treatment", state.completedActions.at(-1)!.completedAtMinute],
    ],
  );
  const [delay, , oxygen] = consequences;
  const spo2 = (changes: typeof delay) => changes?.changes.find(({ vital }) => vital === "SpO₂");
  assert.deepEqual(spo2(delay), { vital: "SpO₂", from: "91%", to: "86%", worse: true });
  assert.equal(spo2(oxygen)?.worse, false);

  // A deterioration during the test that lost the patient is traced too.
  const lost = performItems(started(pe), pe, ["ix.ctpa"]).state;
  assert.equal(createDebrief(lost, pe).consequences.length, 2);
});

/* ------------------------------------------------------- Saves and replay */

test("an encounter replays to the same patient, at the times it recorded", () => {
  let state = perform(started(pe), pe, "hx.pain", "hx.associated_symptoms", "ix.ecg", "ix.fbc");
  state = treat(state, pe, "give_oxygen");
  state = perform(state, pe, "ix.cxr", "ex.general.vitals", "ex.general.hands");
  const replay = replayEncounter(state, pe);
  assert.ok(replay);
  const last = replay.steps.at(-1)!.after;
  assert.deepEqual(last.vitals, state.vitals);
  assert.equal(last.timeMinute, state.timeMinute);
  assert.deepEqual(last.appliedDeteriorationRuleIds, state.appliedDeteriorationRuleIds);
  assert.deepEqual(
    last.completedActions.map((entry) => entry.result?.content),
    state.completedActions.map((entry) => entry.result?.content),
  );
  assert.ok(assessStabilityAlert(state, pe).assessment);
});

test("saves still load: older ones, and ones holding catalogue tests", () => {
  const strip = (state: GameState): GameState => ({
    ...state,
    completedActions: state.completedActions.map(
      ({ entryId: _entry, step: _step, ...entry }) => entry,
    ),
  });
  const legacy = strip(treat(started(pe), pe, "ask_travel", "order_ecg", "give_oxygen"));
  assert.equal(encounterFitsCase(legacy, pe), true);
  assert.equal(replayEncounter(legacy, pe)?.steps.length, 3);
  assert.ok(doneItemIds(legacy.completedActions, pe).has("ix.ecg"));

  const current = perform(started(pe), pe, "ix.lft", "hx.immunisation");
  assert.equal(encounterFitsCase(current, pe), true);
  const foreign = structuredClone(current);
  foreign.completedActions[0]!.actionId = "ix.made_up";
  assert.equal(encounterFitsCase(foreign, pe), false);
});

test("an action filed nowhere is still offered, under its own name", () => {
  const draft: MedicalCase = {
    ...pe,
    actions: pe.actions.map((action): CaseAction => {
      if (action.id !== "ask_travel") return action;
      const { entry: _entry, ...rest } = action;
      return { ...rest, label: "Ask about recent travel" };
    }),
  };
  assert.deepEqual(
    unfiledItems(draft, "history").map(({ id, label }) => [id, label]),
    [["ask_travel", "Ask about recent travel"]],
  );
  const state = perform(started(draft), draft, "ask_travel");
  assert.equal(state.completedActions[0]?.entryId, undefined);
  assert.equal(countDone(state.completedActions, draft, "history"), 1);
  assert.ok(actionIndex(draft).has("ix.fbc"));
});

test("diagnoses are offered alphabetically, whatever order the case lists them in", () => {
  for (const definition of SEED_CASES) {
    const offered = diagnosisChoices(definition).map(({ label }) => label);
    assert.deepEqual(offered, [...offered].sort());
    assert.equal(offered.length, definition.differential.length);
    const reversed = { ...definition, differential: [...definition.differential].reverse() };
    assert.deepEqual(
      diagnosisChoices(reversed).map(({ label }) => label),
      offered,
    );
  }
});

const GIVEAWAYS: Record<string, RegExp> = {
  "The Long Flight": /embol|\bPE\b|clot/i,
  "The Tearing Pain": /dissect|aort|rupture|pericard|tamponade|shear/i,
  "The Sweet Breath": /keto|\bDKA\b|diabet|metabolic|acidosis/i,
  "The Missed Period": /ectopic|pregnan|\bhCG\b|RhD|salping|is bleeding|keeps bleeding/i,
};

test("treatments never name the diagnosis or say they are wrong before they are chosen", () => {
  const verdicts = /untreated|catastrophic|wrong|delay|definitive|does not have|no proven/i;
  for (const definition of SEED_CASES) {
    const giveaway = GIVEAWAYS[definition.title];
    assert.ok(giveaway, definition.title);
    for (const { category, label, riskNote } of definition.actions) {
      if (category !== "treat") continue;
      assert.doesNotMatch(`${label}. ${riskNote}`, giveaway);
      assert.doesNotMatch(riskNote, verdicts);
    }
  }
});

test("a treatment's response does not name the diagnosis while the case is running", () => {
  for (const definition of SEED_CASES) {
    const tests = new Set(
      definition.actions.filter(({ category }) => category === "test").map(({ id }) => id),
    );
    for (const action of definition.actions) {
      // A response that ends the case may say what happened.
      if (action.category !== "treat" || action.immediateFailure) continue;
      const responses = [
        action.result.content,
        action.safeWhen?.explanation ?? "",
        // Nor does one that follows a test hide what the student has already seen.
        ...(action.variants ?? [])
          .filter(({ when }) => !when.afterActions?.some((id) => tests.has(id)))
          .map(({ result }) => result.content ?? ""),
      ];
      for (const text of responses) {
        assert.doesNotMatch(text, GIVEAWAYS[definition.title]!, action.id);
      }
    }
  }
});

test("publishing needs every finding filed and a clinical profile", () => {
  const messages = (definition: MedicalCase) =>
    validateCase(definition).map(({ path, message }) => `${path}: ${message}`);
  for (const definition of SEED_CASES) assert.deepEqual(messages(definition), []);

  const refile = (entry: string | undefined): MedicalCase => ({
    ...pe,
    actions: pe.actions.map((action): CaseAction => {
      if (action.id !== "ask_travel") return action;
      const { entry: _entry, ...rest } = action;
      return entry ? { ...rest, entry } : rest;
    }),
  });
  const unfiled = [
    "actions.ask_travel.entry: Action ask_travel is not filed under the shared catalogue.",
  ];
  assert.deepEqual(messages(refile(undefined)), unfiled);
  assert.deepEqual(messages(refile("ix.fbc")), unfiled, "a question filed under a test");
  assert.deepEqual(messages(refile("hx.made_up")), unfiled);

  const { clinicalProfile: _profile, ...blank } = pe;
  assert.deepEqual(messages(blank), [
    "clinicalProfile: The clinical profile needs at least one condition.",
  ]);
  assert.deepEqual(messages({ ...pe, clinicalProfile: { conditions: [{ id: "gremlins" }] } }), [
    "clinicalProfile: Unknown clinical condition gremlins.",
  ]);
});

let passed = 0;
for (const { name, run } of tests) {
  try {
    run();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}
console.log(`${passed}/${tests.length} workbench tests passed.`);
