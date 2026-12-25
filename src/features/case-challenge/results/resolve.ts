import {
  ECG_ID,
  appliesToPatient,
  catalogueEntry,
  type CatalogueEntry,
  type ExamComponent,
  type Investigation,
} from "../catalogue/index.js";
import {
  arrivalVitals,
  conditionMet,
  finaliseResult,
  selectVariant,
  type PatientMoment,
} from "../live-results.js";
import type { CaseActionResult, EcgPreset, LabRow, MedicalCase } from "../schema.js";
import {
  ANALYTES,
  analyteForRow,
  analyteRange,
  parseResultNumber,
  rowForValue,
  type Analyte,
  type AnalyteId,
  type NumericAnalyte,
} from "./analytes.js";
import { CONDITIONS, isConditionId, type Condition, type ConditionContext } from "./conditions.js";
import { physiologyFinding, physiologyValue } from "./physiology.js";

/*
 * The result of a test or examination the case did not write.
 *
 * A pure function of the case and the patient's state, so the same moment
 * always gives the same answer, and two tests that measure the same thing agree:
 *
 * 1. a value the case reports elsewhere (potassium on its U&E sets potassium
 *    on every other panel)
 * 2. the patient's conditions, then their live vital signs
 * 3. the catalogue's normal report
 */

type AnyCondition = Condition;

/** The patient's conditions at this moment, in the case's order. */
export function activeConditions(
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): AnyCondition[] {
  return (caseDefinition.clinicalProfile?.conditions ?? []).flatMap(({ id, when }) =>
    isConditionId(id) && (!when || conditionMet(when, moment)) ? [CONDITIONS[id]] : [],
  );
}

/** A steady fraction in [0, 1) for a string (FNV-1a). */
function fraction(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0) / 2 ** 32;
}

/** This patient's own healthy value: the same every time, different per case. */
function healthyValue(id: AnalyteId, analyte: NumericAnalyte, caseDefinition: MedicalCase): number {
  const [low, high] = analyteRange(analyte, caseDefinition.patient);
  const [from, to] =
    analyte.typical ??
    (low !== null && high !== null
      ? [low + (high - low) * 0.38, low + (high - low) * 0.62]
      : [low ?? high ?? 0, low ?? high ?? 0]);
  return from + (to - from) * fraction(`${caseDefinition.id}:${id}`);
}

const reportedAnalytes = (entryId: string | undefined): readonly AnalyteId[] => {
  const entry = catalogueEntry(entryId);
  return entry?.kind === "investigation" ? (entry.analytes ?? []) : [];
};

/**
 * Every value the case reports right now, by analyte. A result written for
 * this exact state wins over a base result.
 */
function authoredValues(
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): Map<AnalyteId, LabRow> {
  const current = new Map<AnalyteId, LabRow>();
  const base = new Map<AnalyteId, LabRow>();
  for (const action of caseDefinition.actions) {
    const selected = selectVariant(action, moment);
    if (!selected.result.labs) continue;
    const target = selected.matched ? current : base;
    for (const row of finaliseResult(selected.result, moment.vitals).labs ?? []) {
      const id = analyteForRow(row, reportedAnalytes(action.entry));
      if (id && !target.has(id)) target.set(id, row);
    }
  }
  return new Map([...base, ...current]);
}

/** Reads any analyte for this patient at this moment. */
export function analyteReader(
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): (id: AnalyteId) => number | string {
  const context: ConditionContext = {
    patient: caseDefinition.patient,
    vitals: moment.vitals,
    arrival: arrivalVitals(caseDefinition),
  };
  const conditions = activeConditions(caseDefinition, moment);
  const authored = authoredValues(caseDefinition, moment);
  const known = new Map<string, number | string>();

  const numberFor = (id: string): number | null => {
    if (!Object.hasOwn(ANALYTES, id)) throw new Error(`Unknown analyte: ${id}`);
    const value = read(id as AnalyteId);
    return typeof value === "number" ? value : null;
  };

  const compute = (id: AnalyteId): number | string => {
    const analyte: Analyte = ANALYTES[id];
    if (analyte.kind === "text") {
      const row = authored.get(id);
      if (row) return row.result;
      const effect = conditions
        .map((condition) => condition.labs?.[id])
        .filter((value) => typeof value === "string")
        .at(-1);
      return effect ?? analyte.derive?.(numberFor, caseDefinition.patient) ?? analyte.normal;
    }

    const row = authored.get(id) ?? (analyte.sameAs && authored.get(analyte.sameAs as AnalyteId));
    const written = row ? parseResultNumber(row.result) : null;
    if (written !== null) return written;

    const healthy = healthyValue(id, analyte, caseDefinition);
    const effects = conditions.flatMap((condition) => {
      const effect = condition.labs?.[id];
      return typeof effect === "number" || typeof effect === "function" ? [effect] : [];
    });
    if (effects.length > 0) {
      return effects.reduce<number>(
        (value, effect) => (typeof effect === "function" ? effect(value, context) : effect),
        healthy,
      );
    }
    return (
      physiologyValue(id, context, numberFor, healthy) ??
      analyte.derive?.(numberFor, caseDefinition.patient) ??
      healthy
    );
  };

  function read(id: AnalyteId): number | string {
    const cached = known.get(id);
    if (cached !== undefined) return cached;
    const value = compute(id);
    known.set(id, value);
    return value;
  }
  return read;
}

/** One plain line under a table of results. Says what is abnormal, never why. */
export function summariseLabs(rows: readonly LabRow[]): string {
  const groups: Record<"High" | "Low" | "Abnormal", string[]> = { High: [], Low: [], Abnormal: [] };
  for (const row of rows) {
    if (!row.flag || row.flag === "normal") continue;
    groups[abnormality(row)].push(row.test);
  }
  const lines = Object.entries(groups).flatMap(([name, tests]) =>
    tests.length > 0 ? [`${name}: ${tests.join(", ")}.`] : [],
  );
  if (lines.length > 0) return lines.join(" ");
  return rows.length > 1 ? "All results are within normal limits." : "Within normal limits.";
}

/** Which side of normal a flagged row is on: a critical value can be either. */
function abnormality(row: LabRow): "High" | "Low" | "Abnormal" {
  if (row.flag === "low") return "Low";
  const reference = row.reference ?? "";
  const value = parseResultNumber(row.result.replace("−", "-"));
  if (value === null || !/\d/.test(reference)) return "Abnormal";
  const low = reference.startsWith("<") ? null : parseResultNumber(reference.replace(/^>/, ""));
  return low !== null && value < low ? "Low" : "High";
}

const NORMAL_ECG: { preset: EcgPreset; report: string } = {
  preset: "sinus_normal",
  report: "{rhythm} at {hr} bpm. Normal axis and intervals. No ST or T-wave changes.",
};

function resolveInvestigation(
  entry: Investigation,
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): CaseActionResult {
  const conditions = activeConditions(caseDefinition, moment);
  if (entry.id === ECG_ID) {
    const { preset, report } =
      conditions.flatMap((condition) => (condition.ecg ? [condition.ecg] : [])).at(-1) ??
      NORMAL_ECG;
    return { type: "ecg", content: report, ecg: { preset } };
  }
  if (entry.analytes) {
    const read = analyteReader(caseDefinition, moment);
    const labs = entry.analytes.map((id) => rowForValue(id, read(id), caseDefinition.patient));
    return { type: "lab_table", content: summariseLabs(labs), labs };
  }
  const reports = conditions.flatMap((condition) => condition.reports?.[entry.id] ?? []);
  return {
    type: "text",
    content: reports.length > 0 ? [...new Set(reports)].join(" ") : (entry.report ?? ""),
  };
}

function resolveExamination(
  entry: ExamComponent,
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): CaseActionResult {
  const findings = activeConditions(caseDefinition, moment).flatMap(
    (condition) => condition.exam?.[entry.id] ?? [],
  );
  const context: ConditionContext = {
    patient: caseDefinition.patient,
    vitals: moment.vitals,
    arrival: arrivalVitals(caseDefinition),
  };
  const fromVitals = physiologyFinding(entry.id, moment.vitals, context);
  return {
    type: "text",
    content: findings.length > 0 ? [...new Set(findings)].join(" ") : (fromVitals ?? entry.normal),
  };
}

/**
 * A laboratory result the case wrote, with the test's other rows added, so a
 * written panel is as full as any other. Left alone when it holds a row the
 * catalogue does not know, which might be one of the missing ones by another name.
 */
export function completeLabs(
  result: CaseActionResult,
  entryId: string | undefined,
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): CaseActionResult {
  const reported = reportedAnalytes(entryId);
  if (!result.labs || result.labs.length === 0 || reported.length === 0) return result;
  const written = new Map(result.labs.map((row) => [analyteForRow(row, reported), row]));
  if (written.has(null)) return result;
  const read = analyteReader(caseDefinition, moment);
  return {
    ...result,
    labs: [
      ...reported.map((id) => written.get(id) ?? rowForValue(id, read(id), caseDefinition.patient)),
      ...result.labs.filter((row) => !reported.includes(analyteForRow(row, reported)!)),
    ],
  };
}

/** What a student gets from an entry the case says nothing about. */
export function resolveEntry(
  entry: CatalogueEntry,
  caseDefinition: MedicalCase,
  moment: PatientMoment,
): CaseActionResult {
  if (!appliesToPatient(entry, caseDefinition.patient)) {
    return {
      type: "text",
      content: "Not applicable to this patient.",
      findings: [{ label: entry.label, value: "", status: "not_applicable" }],
    };
  }
  switch (entry.kind) {
    case "history":
      return {
        type: "text",
        content: "Nothing is documented about this.",
        findings: (entry.fields.length > 0 ? entry.fields : [entry.label]).map((label) => ({
          label,
          value: "",
          status: "undocumented" as const,
        })),
      };
    case "examination":
      return finaliseResult(resolveExamination(entry, caseDefinition, moment), moment.vitals);
    default:
      return finaliseResult(resolveInvestigation(entry, caseDefinition, moment), moment.vitals);
  }
}
