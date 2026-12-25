import type {
  CaseAction,
  CaseActionResult,
  ClinicalFinding,
  MedicalCase,
  ResultCondition,
  VitalsDelta,
} from "./schema.js";

/*
 * The patient's live vital signs, and how a result is read against them. Shared
 * by the engine (authored results) and `results/` (generated ones).
 */

export interface RuntimeVitals {
  hr: number;
  systolicBp: number;
  diastolicBp: number;
  rr: number;
  spo2: number;
  temp: number;
}

/** The patient at the moment a result is read. */
export interface PatientMoment {
  vitals: RuntimeVitals;
  appliedDeteriorationRuleIds: readonly string[];
  /** Everything completed before this moment. */
  completed: ReadonlySet<string>;
}

export function parseBloodPressure(bp: string): { systolicBp: number; diastolicBp: number } {
  const match = bp.match(/(\d+)\s*\/\s*(\d+)/);
  if (!match?.[1] || !match[2]) {
    throw new Error(`Invalid blood pressure value: ${bp}`);
  }
  return { systolicBp: Number(match[1]), diastolicBp: Number(match[2]) };
}

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function applyVitalsDelta(vitals: RuntimeVitals, delta: VitalsDelta): RuntimeVitals {
  return {
    hr: Math.round(clamp(vitals.hr + (delta.hr ?? 0), 0, 260)),
    systolicBp: Math.round(clamp(vitals.systolicBp + (delta.systolicBp ?? 0), 30, 280)),
    diastolicBp: Math.round(clamp(vitals.diastolicBp + (delta.diastolicBp ?? 0), 15, 180)),
    rr: Math.round(clamp(vitals.rr + (delta.rr ?? 0), 0, 70)),
    spo2: Math.round(clamp(vitals.spo2 + (delta.spo2 ?? 0), 0, 100)),
    temp: Math.round(clamp(vitals.temp + (delta.temp ?? 0), 25, 45) * 10) / 10,
  };
}

/** The vital signs the patient arrives with. */
export function arrivalVitals(caseDefinition: Pick<MedicalCase, "vitalsTimeline">): RuntimeVitals {
  const first = caseDefinition.vitalsTimeline[0];
  if (!first) throw new Error("A case needs initial vital signs.");
  const { hr, rr, spo2, temp } = first;
  return { hr, ...parseBloodPressure(first.bp), rr, spo2, temp };
}

export function conditionMet(condition: ResultCondition, moment: PatientMoment): boolean {
  const { completed, vitals } = moment;
  if (condition.afterActions?.some((id) => !completed.has(id))) return false;
  if (condition.notAfterActions?.some((id) => completed.has(id))) return false;
  const fired = new Set(moment.appliedDeteriorationRuleIds);
  if (condition.afterDeterioration?.some((id) => !fired.has(id))) return false;
  for (const [sign, range] of Object.entries(condition.vitals ?? {})) {
    const value = vitals[sign as keyof RuntimeVitals];
    if (range?.atLeast !== undefined && value < range.atLeast) return false;
    if (range?.below !== undefined && value >= range.below) return false;
  }
  return true;
}

function rhythmName(hr: number): string {
  if (hr >= 100) return "Sinus tachycardia";
  if (hr < 60) return "Sinus bradycardia";
  return "Sinus rhythm";
}

/** Fill `{hr}`, `{sbp-34}`, `{rhythm}`… with the patient's live values. */
export function interpolateVitals(text: string, vitals: RuntimeVitals): string {
  return text.replace(
    /\{(hr|bp|sbp|dbp|rr|spo2|temp|rhythm)([+-]\d+)?\}/g,
    (_match, token: string, offsetText?: string) => {
      const offset = offsetText ? Number(offsetText) : 0;
      switch (token) {
        case "hr":
          return String(vitals.hr + offset);
        case "bp":
          return formatBloodPressure(vitals);
        case "sbp":
          return String(vitals.systolicBp + offset);
        case "dbp":
          return String(vitals.diastolicBp + offset);
        case "rr":
          return String(vitals.rr + offset);
        case "spo2":
          return String(Math.min(100, vitals.spo2 + offset));
        case "temp":
          return (vitals.temp + offset).toFixed(1);
        default:
          return rhythmName(vitals.hr);
      }
    },
  );
}

/**
 * Pick the variant that matches the patient's state as the action completes
 * (after deterioration during it, before its own effect).
 */
export function selectVariant(
  action: CaseAction,
  moment: PatientMoment,
): { result: CaseActionResult; vitalsEffect: VitalsDelta | undefined; matched: boolean } {
  const variant = action.variants?.find((candidate) => conditionMet(candidate.when, moment));
  if (!variant) {
    return { result: action.result, vitalsEffect: action.vitalsEffect, matched: false };
  }
  return {
    matched: true,
    result: { ...action.result, ...variant.result },
    vitalsEffect: variant.vitalsEffect ?? action.vitalsEffect,
  };
}

/** Bind a selected result to the vitals it was observed at. */
export function finaliseResult(result: CaseActionResult, vitals: RuntimeVitals): CaseActionResult {
  return {
    ...result,
    content: interpolateVitals(result.content, vitals),
    ...(result.labs
      ? {
          labs: result.labs.map((row) => ({
            ...row,
            result: interpolateVitals(row.result, vitals),
          })),
        }
      : {}),
    ...(result.findings
      ? {
          findings: result.findings.map((finding) => ({
            ...finding,
            value: interpolateVitals(finding.value, vitals),
          })),
        }
      : {}),
    ...(result.ecg ? { ecg: { ...result.ecg, heartRate: vitals.hr } } : {}),
  };
}

export function formatBloodPressure(vitals: RuntimeVitals): string {
  return `${vitals.systolicBp}/${vitals.diastolicBp}`;
}

/** The findings that say something: not "not documented" or "not applicable". */
export function knownFindings({ findings }: Pick<CaseActionResult, "findings">): ClinicalFinding[] {
  return (findings ?? []).filter(
    ({ status }) => status !== "undocumented" && status !== "not_applicable",
  );
}

/** A result in one line: its structured findings when it has any. */
export function resultText(result: Pick<CaseActionResult, "content" | "findings">): string {
  const known = knownFindings(result);
  return known.length > 0
    ? known.map(({ label, value }) => `${label}: ${value}`).join("; ")
    : result.content;
}
