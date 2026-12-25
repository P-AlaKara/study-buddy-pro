import { studySpecialtyLabel } from "../../../lib/study-specialties.js";
import type { CasePatient } from "../schema.js";
import type { ExamSystemId, InvestigationCategoryId } from "./types.js";

/*
 * How each specialty arranges the shared catalogue. A specialty can add topics
 * and body systems, and bring the ones it uses most to the front. It never
 * removes anything, and every investigation stays available in every case.
 */

export interface SpecialtyLayout {
  /** History topics it adds. */
  history?: readonly string[];
  /** Body systems it adds or brings forward, most used first. */
  systems?: readonly ExamSystemId[];
  /** Investigation categories it brings forward. */
  investigations?: readonly InvestigationCategoryId[];
}

/** Offered in every case. */
export const CORE_HISTORY: readonly string[] = [
  "hx.presenting_illness",
  "hx.pain",
  "hx.associated_symptoms",
  "hx.medical",
  "hx.surgical",
  "hx.drugs",
  "hx.allergies",
  "hx.family",
  "hx.social",
  "hx.systems_review",
  "hx.travel_exposure",
  "hx.occupational",
  "hx.immunisation",
  "hx.mental_health",
  "hx.functional",
  "hx.nutrition",
  "hx.sexual",
];

export const CORE_SYSTEMS: readonly ExamSystemId[] = [
  "general",
  "cardiovascular",
  "respiratory",
  "abdominal",
  "neurological",
  "musculoskeletal",
  "vascular",
  "head_neck",
  "genitourinary",
  "mental_state",
];

const WOMENS_HEALTH: SpecialtyLayout = {
  history: ["hx.menstrual", "hx.obstetric", "hx.gynaecological"],
  systems: ["pelvic", "obstetric"],
};

const CHILD_HEALTH: SpecialtyLayout = {
  history: ["hx.birth_development", "hx.feeding", "hx.immunisation"],
  systems: ["child"],
};

/** Keyed by the label `studySpecialtyLabel` gives, in lower case. */
const SPECIALTIES: Readonly<Record<string, SpecialtyLayout>> = {
  "emergency medicine": {
    investigations: ["bedside", "laboratory", "imaging", "cardiac"],
  },
  "internal medicine": {},
  surgery: { systems: ["general", "abdominal"] },
  "obstetrics & gynaecology": {
    ...WOMENS_HEALTH,
    systems: ["general", "abdominal", "pelvic", "obstetric"],
    investigations: ["bedside", "laboratory", "imaging"],
  },
  paediatrics: { ...CHILD_HEALTH, systems: ["general", "child", "respiratory"] },
  cardiology: {
    systems: ["general", "cardiovascular", "respiratory", "vascular"],
    investigations: ["cardiac", "laboratory", "imaging"],
  },
  "cardiothoracic surgery": { systems: ["general", "cardiovascular", "respiratory", "vascular"] },
  pulmonology: { systems: ["general", "respiratory", "cardiovascular"] },
  "respiratory medicine": { systems: ["general", "respiratory", "cardiovascular"] },
  gastroenterology: { systems: ["general", "abdominal"] },
  neurology: { systems: ["general", "neurological", "head_neck", "mental_state"] },
  psychiatry: { systems: ["mental_state", "general", "neurological"] },
  orthopaedics: { systems: ["general", "musculoskeletal", "vascular", "neurological"] },
  rheumatology: { systems: ["general", "musculoskeletal"] },
  urology: { systems: ["general", "abdominal", "genitourinary"] },
  nephrology: { systems: ["general", "cardiovascular", "abdominal"] },
  "infectious diseases": {
    investigations: ["laboratory", "microbiology", "imaging"],
  },
};

const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

/** What the patient's age and sex add, whatever the specialty. */
function forPatient({ age, sex }: Pick<CasePatient, "age" | "sex">): SpecialtyLayout[] {
  const female = sex.trim().toLowerCase().startsWith("f");
  return [
    ...(female && age >= 11 ? [{ ...WOMENS_HEALTH, systems: ["pelvic"] as const }] : []),
    ...(age < 16 ? [CHILD_HEALTH] : []),
  ];
}

/**
 * The arrangement for a case. Every specialty on the case can add topics; only
 * the first sets the order, so the order gives no more away than the case card.
 */
export function layoutFor(
  specialties: readonly string[],
  patient: Pick<CasePatient, "age" | "sex">,
): Required<SpecialtyLayout> {
  const layouts = specialties.map(
    (tag) => SPECIALTIES[studySpecialtyLabel(tag).toLowerCase()] ?? {},
  );
  const [primary = {}] = layouts;
  const all = [...layouts, ...forPatient(patient)];
  return {
    history: unique([...CORE_HISTORY, ...all.flatMap((layout) => layout.history ?? [])]),
    systems: unique([
      ...(primary.systems ?? []),
      ...CORE_SYSTEMS,
      ...all.flatMap((layout) => layout.systems ?? []),
    ]),
    investigations: unique([
      ...(primary.investigations ?? []),
      "laboratory",
      "imaging",
      "cardiac",
      "microbiology",
      "bedside",
      "other",
    ]),
  };
}
