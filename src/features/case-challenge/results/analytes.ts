import type { CasePatient, LabRow } from "../schema.js";

/*
 * Laboratory analytes: how each one is named, measured and judged. Reference
 * ranges are for adults (the same ones the authored cases use); a value's flag
 * always comes from its range, never from the case.
 */

type Bound = number | null;
export type PatientFacts = Pick<CasePatient, "age" | "sex">;

/**
 * Reads another analyte's current value, so related results always agree. The
 * id is a plain string because `AnalyteId` is derived from the table below;
 * the resolver rejects an unknown one and the tests read every analyte.
 */
export type ReadAnalyte = (id: string) => number | null;

interface AnalyteBase {
  label: string;
  /** Other row names a case may use for the same measurement. */
  aliases?: readonly string[];
}

export interface NumericAnalyte extends AnalyteBase {
  kind: "number";
  unit: string;
  decimals: number;
  range: readonly [Bound, Bound] | ((patient: PatientFacts) => readonly [Bound, Bound]);
  /** Where healthy values usually sit. Defaults to the middle of the range. */
  typical?: readonly [number, number];
  /** Dangerous outside these. */
  critical?: { below?: number; above?: number };
  /** Another analyte measuring the same thing (capillary and laboratory glucose). */
  sameAs?: string;
  /** Computed from other analytes when the case and conditions say nothing. */
  derive?: (read: ReadAnalyte, patient: PatientFacts) => number | null;
}

export interface TextAnalyte extends AnalyteBase {
  kind: "text";
  normal: string;
  reference: string;
  derive?: (read: ReadAnalyte, patient: PatientFacts) => string | null;
}

export type Analyte = NumericAnalyte | TextAnalyte;

const isFemale = (patient: PatientFacts) => patient.sex.trim().toLowerCase().startsWith("f");

const num = (
  label: string,
  unit: string,
  decimals: number,
  range: NumericAnalyte["range"],
  more: Partial<NumericAnalyte> = {},
): NumericAnalyte => ({ kind: "number", label, unit, decimals, range, ...more });

const text = (
  label: string,
  normal: string,
  reference = normal,
  more: Partial<TextAnalyte> = {},
): TextAnalyte => ({ kind: "text", label, normal, reference, ...more });

const negative = (label: string, more: Partial<TextAnalyte> = {}) =>
  text(label, "Negative", "Negative", more);

/** Dipstick bands for a blood concentration. */
const pluses = (value: number | null, steps: readonly number[]): string | null => {
  if (value === null) return null;
  const band = steps.filter((step) => value >= step).length;
  return band === 0 ? null : `${band}+`;
};

const ANALYTE_DEFINITIONS = {
  /* Haematology */
  hb: num(
    "Haemoglobin",
    "g/dL",
    1,
    (patient) =>
      patient.age < 12 ? [11.5, 15.5] : isFemale(patient) ? [12.0, 15.5] : [13.0, 17.0],
    { critical: { below: 8 }, aliases: ["hb", "hgb"] },
  ),
  wbc: num("WBC", "×10⁹/L", 1, [4.0, 11.0], {
    typical: [5.4, 8.6],
    critical: { below: 1, above: 30 },
    aliases: ["white cells", "white cell count", "wcc", "leucocytes"],
  }),
  neutrophils: num("Neutrophils", "×10⁹/L", 1, [2.0, 7.5], {
    critical: { below: 0.5 },
    derive: (read) => {
      const wbc = read("wbc");
      return wbc === null ? null : wbc * (wbc > 11 ? 0.8 : 0.6);
    },
  }),
  platelets: num("Platelets", "×10⁹/L", 0, [150, 400], {
    typical: [210, 310],
    critical: { below: 50 },
    aliases: ["plt"],
  }),
  mcv: num("MCV", "fL", 0, [80, 100], { typical: [85, 93] }),
  film: text("Blood film", "Normal red cells, white cells and platelets", "Normal"),
  reticulocytes: num("Reticulocytes", "%", 1, [0.5, 2.5], { typical: [0.8, 1.6] }),
  esr: num("ESR", "mm/hr", 0, [null, 20], { typical: [5, 14] }),
  inr: num("INR", "", 1, [0.8, 1.2], { typical: [0.9, 1.1], critical: { above: 4 } }),
  pt: num("Prothrombin time", "s", 1, [11, 14], {
    derive: (read) => {
      const inr = read("inr");
      return inr === null ? null : 12.3 * inr;
    },
  }),
  aptt: num("APTT", "s", 0, [25, 37], { typical: [28, 33] }),
  fibrinogen: num("Fibrinogen", "g/L", 1, [2.0, 4.0], {
    typical: [2.5, 3.4],
    critical: { below: 1 },
  }),
  d_dimer: num("D-dimer", "ng/mL FEU", 0, [null, 500], { typical: [150, 380] }),
  blood_group: text("Blood group", "O RhD positive", ""),
  antibody_screen: negative("Antibody screen"),
  ferritin: num("Ferritin", "µg/L", 0, (patient) => (isFemale(patient) ? [15, 200] : [30, 300]), {
    typical: [50, 120],
  }),
  transferrin_saturation: num("Transferrin saturation", "%", 0, [20, 50], { typical: [25, 38] }),
  b12: num("Vitamin B12", "ng/L", 0, [200, 900], { typical: [320, 560] }),
  folate: num("Folate", "µg/L", 1, [4.0, null], { typical: [6, 12] }),
  sickle: negative("Sickle solubility"),
  g6pd: text("G6PD activity", "Normal", "Normal"),
  dat: negative("Direct antiglobulin test"),
  haptoglobin: num("Haptoglobin", "g/L", 1, [0.3, 2.0], { typical: [0.7, 1.5] }),
  ldh: num("LDH", "U/L", 0, [125, 250], { typical: [150, 215] }),
  thrombophilia: text("Thrombophilia screen", "No abnormality detected", "Normal"),
  antiphospholipid: negative("Antiphospholipid antibodies"),

  /* Renal, liver and general biochemistry */
  sodium: num("Sodium", "mmol/L", 0, [135, 145], {
    typical: [137, 142],
    critical: { below: 120, above: 160 },
  }),
  potassium: num("Potassium", "mmol/L", 1, [3.5, 5.0], {
    typical: [3.8, 4.5],
    critical: { below: 2.8, above: 6.0 },
  }),
  chloride: num("Chloride", "mmol/L", 0, [95, 106], { typical: [99, 104] }),
  urea: num("Urea", "mmol/L", 1, [2.5, 7.8], { typical: [3.8, 6.2], critical: { above: 30 } }),
  creatinine: num(
    "Creatinine",
    "µmol/L",
    0,
    (patient) => (patient.age < 12 ? [25, 60] : isFemale(patient) ? [45, 90] : [60, 110]),
    { critical: { above: 350 } },
  ),
  egfr: num("eGFR", "mL/min/1.73 m²", 0, [60, null], {
    typical: [98, 118],
    critical: { below: 15 },
    // CKD-EPI 2021, which is for adults only.
    derive: (read, patient) => {
      const creatinine = read("creatinine");
      if (creatinine === null || patient.age < 18) return null;
      const female = isFemale(patient);
      const kappa = female ? 61.9 : 79.6;
      const ratio = creatinine / kappa;
      const value =
        142 *
        Math.min(ratio, 1) ** (female ? -0.241 : -0.302) *
        Math.max(ratio, 1) ** -1.2 *
        0.9938 ** patient.age *
        (female ? 1.012 : 1);
      return Math.min(125, value);
    },
  }),
  crp: num("CRP", "mg/L", 0, [null, 5], { typical: [1, 4] }),
  procalcitonin: num("Procalcitonin", "ng/mL", 2, [null, 0.25], { typical: [0.03, 0.09] }),
  bilirubin: num("Bilirubin", "µmol/L", 0, [null, 21], { typical: [6, 14] }),
  alt: num("ALT", "U/L", 0, [null, 40], { typical: [14, 29], critical: { above: 1000 } }),
  alp: num("ALP", "U/L", 0, [30, 130], { typical: [52, 92] }),
  albumin: num("Albumin", "g/L", 0, [35, 50], { typical: [39, 45] }),
  glucose: num("Glucose", "mmol/L", 1, [3.9, 7.8], {
    typical: [4.9, 6.4],
    critical: { below: 3.0, above: 25 },
    sameAs: "capillary_glucose",
    aliases: ["plasma glucose", "serum glucose", "lab glucose"],
  }),
  capillary_glucose: num("Capillary glucose", "mmol/L", 1, [4.0, 7.8], {
    critical: { below: 3.0, above: 25 },
    sameAs: "glucose",
    derive: (read) => read("glucose"),
  }),
  ketones: num("Capillary ketones", "mmol/L", 1, [null, 0.6], {
    typical: [0.1, 0.3],
    critical: { above: 5.5 },
    aliases: ["blood ketones", "ketones", "beta-hydroxybutyrate"],
  }),
  hba1c: num("HbA1c", "mmol/mol", 0, [20, 41], { typical: [31, 37] }),
  calcium: num("Adjusted calcium", "mmol/L", 2, [2.2, 2.6], {
    typical: [2.28, 2.46],
    critical: { below: 1.9, above: 3.0 },
  }),
  phosphate: num("Phosphate", "mmol/L", 2, [0.8, 1.5], { typical: [0.95, 1.3] }),
  magnesium: num("Magnesium", "mmol/L", 2, [0.7, 1.0], { typical: [0.78, 0.92] }),
  amylase: num("Amylase", "U/L", 0, [28, 100], { typical: [42, 78] }),
  lipase: num("Lipase", "U/L", 0, [10, 60], { typical: [20, 42] }),
  lactate: num("Lactate", "mmol/L", 1, [0.5, 2.2], {
    typical: [0.9, 1.4],
    critical: { above: 4.0 },
  }),
  osmolality: num("Serum osmolality", "mOsm/kg", 0, [275, 295], {
    critical: { above: 320 },
    derive: (read) => {
      const [sodium, urea, glucose] = [read("sodium"), read("urea"), read("glucose")];
      if (sodium === null || urea === null || glucose === null) return null;
      return 2 * sodium + urea + glucose;
    },
  }),
  urate: num("Urate", "µmol/L", 0, (patient) => (isFemale(patient) ? [140, 360] : [200, 430]), {
    typical: [240, 330],
  }),
  ammonia: num("Ammonia", "µmol/L", 0, [null, 50], { typical: [15, 34] }),

  /* Cardiac */
  troponin: num("High-sensitivity troponin", "ng/L", 0, [null, 14], {
    typical: [3, 8],
    critical: { above: 500 },
    aliases: ["troponin", "troponin t", "troponin i", "hs-troponin"],
  }),
  ck: num("Creatine kinase", "U/L", 0, [40, 200], { typical: [70, 140] }),
  nt_probnp: num("NT-proBNP", "ng/L", 0, [null, 300], { typical: [40, 140], aliases: ["bnp"] }),

  /* Endocrine and lipids */
  tsh: num("TSH", "mU/L", 1, [0.4, 4.0], { typical: [1.1, 2.6] }),
  free_t4: num("Free T4", "pmol/L", 0, [9, 23], { typical: [13, 18] }),
  cortisol: num("Random cortisol", "nmol/L", 0, [140, 690], { typical: [380, 560] }),
  cholesterol: num("Total cholesterol", "mmol/L", 1, [null, 5.0], { typical: [3.9, 4.8] }),
  hdl: num("HDL cholesterol", "mmol/L", 1, [1.0, null], { typical: [1.2, 1.6] }),
  triglycerides: num("Triglycerides", "mmol/L", 1, [null, 1.7], { typical: [0.8, 1.4] }),
  hcg: num("Serum β-hCG", "IU/L", 0, [null, 5], {
    typical: [1, 2],
    critical: { above: 1500 },
    aliases: ["b-hcg", "beta-hcg", "serum hcg"],
  }),

  /* Drug levels */
  paracetamol: num("Paracetamol", "mg/L", 0, [null, 10], { typical: [0, 3] }),
  salicylate: num("Salicylate", "mg/L", 0, [null, 20], { typical: [0, 6] }),
  ethanol: num("Ethanol", "mg/dL", 0, [null, 10], { typical: [0, 3] }),

  /* Tumour markers and immunology */
  psa: num("PSA", "ng/mL", 1, [null, 4.0], { typical: [0.6, 2.2] }),
  ca125: num("CA-125", "U/mL", 0, [null, 35], { typical: [8, 20] }),
  cea: num("CEA", "ng/mL", 1, [null, 5.0], { typical: [0.8, 2.4] }),
  afp: num("AFP", "ng/mL", 1, [null, 10], { typical: [1.5, 4.5] }),
  ana: negative("Antinuclear antibodies"),
  dsdna: negative("Anti-dsDNA antibodies"),
  anca: negative("ANCA"),
  rheumatoid_factor: negative("Rheumatoid factor"),
  anti_ccp: negative("Anti-CCP antibodies"),
  complement: text("Complement C3 and C4", "Within normal limits", "Normal"),
  ttg: negative("Tissue transglutaminase IgA"),
  islet_antibodies: negative("GAD and islet antibodies"),

  /* Blood gases */
  ph: num("pH", "", 2, [7.35, 7.45], { critical: { below: 7.2, above: 7.6 } }),
  pao2: num("PaO₂", "kPa", 1, [10.7, 13.3], { critical: { below: 6.7 } }),
  paco2: num("PaCO₂", "kPa", 1, [4.7, 6.0], { critical: { above: 8.0 } }),
  pvco2: num("PvCO₂", "kPa", 1, [5.3, 6.8], {
    critical: { above: 9.0 },
    derive: (read) => {
      const paco2 = read("paco2");
      return paco2 === null ? null : paco2 + 0.7;
    },
  }),
  bicarbonate: num("Bicarbonate", "mmol/L", 0, [22, 28], {
    typical: [23, 26],
    critical: { below: 10 },
    aliases: ["hco3"],
  }),
  base_excess: num("Base excess", "mmol/L", 0, [-2, 2], {
    derive: (read) => {
      const [bicarbonate, ph] = [read("bicarbonate"), read("ph")];
      if (bicarbonate === null || ph === null) return null;
      return 0.93 * (bicarbonate - 24.4 + 14.8 * (ph - 7.4));
    },
  }),

  /* Urine */
  urine_glucose: negative("Urine glucose", {
    aliases: ["glucose (urine)"],
    derive: (read) => pluses(read("glucose"), [10, 13, 17, 22]),
  }),
  urine_ketones: negative("Urine ketones", {
    derive: (read) => pluses(read("ketones"), [0.6, 1.5, 3, 4.5]),
  }),
  urine_blood: negative("Urine blood"),
  urine_protein: negative("Urine protein"),
  urine_leucocytes: negative("Urine leucocytes and nitrites", {
    aliases: ["urine leucocytes", "urine nitrites", "urine leucocytes nitrites"],
  }),
  urine_hcg: negative("Urine hCG", {
    aliases: ["urine pregnancy test"],
    derive: (read) => ((read("hcg") ?? 0) >= 25 ? "Positive" : null),
  }),
  urine_acr: num("Urine albumin:creatinine ratio", "mg/mmol", 1, [null, 3.0], {
    typical: [0.4, 1.4],
  }),
  urine_sodium: num("Urine sodium", "mmol/L", 0, [20, 200], { typical: [50, 110] }),
  urine_drug_screen: text("Urine drug screen", "No drugs detected", "None detected"),

  /* Infection */
  malaria: negative("Malaria antigen and film", { aliases: ["malaria rdt"] }),
  hiv: text("HIV antigen and antibody", "Not detected"),
  hbsag: text("Hepatitis B surface antigen", "Not detected"),
  hcv: text("Hepatitis C antibody", "Not detected"),
  syphilis: text("Syphilis serology", "Not detected"),

  /* Cerebrospinal fluid */
  csf_pressure: num("Opening pressure", "cmH₂O", 0, [10, 20], { typical: [12, 17] }),
  csf_white_cells: num("CSF white cells", "/mm³", 0, [null, 5], { typical: [0, 3] }),
  csf_red_cells: num("CSF red cells", "/mm³", 0, [null, 5], { typical: [0, 3] }),
  csf_protein: num("CSF protein", "g/L", 2, [0.15, 0.45], { typical: [0.22, 0.38] }),
  csf_glucose: num("CSF glucose", "mmol/L", 1, [2.2, 4.4], {
    typical: [2.9, 3.8],
    derive: (read) => {
      const glucose = read("glucose");
      return glucose === null ? null : glucose * 0.62;
    },
  }),
  csf_gram: text("CSF Gram stain", "No organisms seen"),
} satisfies Record<string, Analyte>;

export type AnalyteId = keyof typeof ANALYTE_DEFINITIONS;

export const ANALYTES: Readonly<Record<AnalyteId, Analyte>> = ANALYTE_DEFINITIONS;
export const ANALYTE_IDS = Object.keys(ANALYTE_DEFINITIONS) as AnalyteId[];

export function analyteRange(
  analyte: NumericAnalyte,
  patient: PatientFacts,
): readonly [Bound, Bound] {
  return typeof analyte.range === "function" ? analyte.range(patient) : analyte.range;
}

const normaliseName = (name: string) =>
  name
    .toLowerCase()
    .replace(/β/g, "b")
    .replace(/₂/g, "2")
    .replace(/₃/g, "3")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const BY_NAME = new Map<string, AnalyteId>();
for (const id of ANALYTE_IDS) {
  const analyte: Analyte = ANALYTES[id];
  for (const name of [analyte.label, id.replaceAll("_", " "), ...(analyte.aliases ?? [])]) {
    const key = normaliseName(name);
    if (!BY_NAME.has(key)) BY_NAME.set(key, id);
  }
}

/**
 * The analyte an authored results row reports, or null when it is not in the
 * catalogue. `reported` is what the test it belongs to measures: on a urine
 * dipstick, a row called just "Glucose" is urine glucose, not blood glucose.
 */
export function analyteForRow(
  row: Pick<LabRow, "test" | "result">,
  reported: readonly AnalyteId[] = [],
): AnalyteId | null {
  const name = normaliseName(row.test);
  const inUrine = BY_NAME.get(`urine ${name}`);
  if (inUrine && reported.includes(inUrine)) return inUrine;
  const id = BY_NAME.get(name) ?? null;
  if (id === null || ANALYTES[id].kind === "text") return id;
  // A measured analyte needs a measured value ("4+" is a dipstick reading).
  return /\d/.test(row.result) && !/^\s*\d\s*\+/.test(row.result) ? id : null;
}

/** The number in an authored result such as "3,480 ng/mL FEU". */
export function parseResultNumber(result: string): number | null {
  const match = result.replaceAll(",", "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function formatNumber(value: number, decimals: number): string {
  const [whole, fraction] = Math.abs(value).toFixed(decimals).split(".") as [string, string?];
  const grouped = whole.length > 3 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  const digits = fraction ? `${grouped}.${fraction}` : grouped;
  return value < 0 && Number(value.toFixed(decimals)) !== 0 ? `−${digits}` : digits;
}

function referenceText([low, high]: readonly [Bound, Bound], decimals: number): string {
  const show = (value: number) => formatNumber(value, decimals);
  if (low !== null && high !== null) {
    return low < 0 ? `${show(low)} to +${show(high)}` : `${show(low)}–${show(high)}`;
  }
  return high !== null ? `<${show(high)}` : `>${show(low ?? 0)}`;
}

/** A results row for a value, flagged against the analyte's own range. */
export function rowForValue(id: AnalyteId, value: number | string, patient: PatientFacts): LabRow {
  const analyte = ANALYTES[id];
  if (analyte.kind === "text") {
    const result = String(value);
    return {
      test: analyte.label,
      result,
      reference: analyte.reference,
      flag: result === analyte.normal || analyte.reference === "" ? "normal" : "high",
    };
  }
  const { decimals, unit, critical } = analyte;
  // Judge the figure the student reads, not the unrounded one behind it.
  const shown = Number(Number(value).toFixed(decimals));
  const range = analyteRange(analyte, patient);
  const [low, high] = range;
  const flag: LabRow["flag"] =
    (critical?.below !== undefined && shown < critical.below) ||
    (critical?.above !== undefined && shown > critical.above)
      ? "critical"
      : low !== null && shown < low
        ? "low"
        : high !== null && shown > high
          ? "high"
          : "normal";
  return {
    test: analyte.label,
    result: `${formatNumber(shown, decimals)}${unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}`,
    reference: referenceText(range, decimals),
    flag,
  };
}
