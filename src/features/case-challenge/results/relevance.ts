import { CATALOGUE_ENTRIES } from "../catalogue/index.js";
import type { Investigation } from "../catalogue/types.js";
import type { MedicalCase } from "../schema.js";
import { CONDITIONS, isConditionId } from "./conditions.js";

/*
 * Which tests are worth ordering for a diagnosis. A test the case did not
 * write counts as low value only when it is not a routine baseline and would
 * not be a sensible step for the real problem or for anything on the case's
 * differential. Generous on purpose: a reasonable test is never penalised.
 *
 * Tests are named without their "ix." prefix.
 */

const PREGNANCY = ["hcg", "urine_hcg"];
const CHEST = ["cxr", "troponin", "abg", "echo", "nt_probnp", "d_dimer", "lung_ultrasound"];
const SEPSIS = ["blood_culture", "procalcitonin", "coagulation", "cxr", "urine_culture", "abg"];
const SURGICAL = [
  "group_save",
  "coagulation",
  "amylase",
  "lipase",
  "us_abdomen",
  "ct_abdomen",
  "cxr_erect",
  "fast",
  "capillary_ketones",
];
const BLEEDING = ["group_save", "crossmatch", "coagulation", "fast", "pocus_ivc", "abg"];
const METABOLIC = [
  "capillary_ketones",
  "abg",
  "osmolality",
  "hba1c",
  "magnesium",
  "bone_profile",
  "islet_antibodies",
  "amylase",
  "lipase",
];

const SENSIBLE_TESTS: ReadonlyArray<{ diagnosis: RegExp; tests: readonly string[] }> = [
  {
    diagnosis: /pulmonary embol|\bpe\b|thrombo-?embol/i,
    tests: [...CHEST, "ctpa", "vq", "us_doppler_leg", "coagulation", "ct_chest"],
  },
  {
    diagnosis: /deep vein|\bdvt\b|vein thrombosis/i,
    tests: ["d_dimer", "us_doppler_leg", "coagulation"],
  },
  {
    diagnosis: /dissection|aneurysm/i,
    tests: [
      ...CHEST,
      ...BLEEDING,
      "ct_aorta",
      "mr_aorta",
      "toe",
      "ct_chest",
      "us_aorta",
      "urine_drug_screen",
    ],
  },
  {
    diagnosis: /coronary|stemi|myocardial|infarct|angina|heart attack/i,
    tests: [
      ...CHEST,
      "coronary_angiogram",
      "ct_coronary",
      "ck",
      "lipids",
      "hba1c",
      "coagulation",
      "magnesium",
    ],
  },
  {
    diagnosis: /pericard|tamponade|myocarditis|effusion/i,
    tests: [...CHEST, "ck", "esr", "cardiac_mri", "tft", "respiratory_viral", "ct_chest"],
  },
  {
    diagnosis: /heart failure|pulmonary oedema|cardiomyopathy|valv/i,
    tests: [...CHEST, "tft", "toe", "cardiac_mri"],
  },
  {
    diagnosis: /arrhythm|fibrillation|flutter|tachycardia|syncope|palpitation/i,
    tests: [...CHEST, "tft", "magnesium", "bone_profile", "holter", "toe"],
  },
  { diagnosis: /endocarditis/i, tests: [...SEPSIS, "echo", "toe", "esr"] },
  { diagnosis: /anxiety|panic/i, tests: ["tft", "cxr", "abg", "troponin", "d_dimer"] },
  {
    diagnosis: /pneumonia|chest infection|bronchi|covid|influenza/i,
    tests: [...SEPSIS, "sputum_culture", "respiratory_viral", "lung_ultrasound", "ct_chest", "hiv"],
  },
  { diagnosis: /tubercul|\btb\b/i, tests: ["cxr", "sputum_tb", "hiv", "ct_chest", "esr"] },
  { diagnosis: /pneumothorax/i, tests: ["cxr", "ct_chest", "lung_ultrasound", "abg"] },
  {
    diagnosis: /asthma|copd|airflow|obstructive pulmonary/i,
    tests: ["cxr", "abg", "peak_flow", "spirometry", "respiratory_viral", "sputum_culture"],
  },
  {
    diagnosis: /reflux|oesophag|peptic|ulcer|gastritis|dyspepsia/i,
    tests: ["ogd", "amylase", "lipase", "cxr_erect", "troponin", "contrast_swallow"],
  },
  {
    diagnosis: /ectopic|miscarriage|pregnan|abortion|molar/i,
    tests: [
      ...PREGNANCY,
      ...BLEEDING,
      "us_transvaginal",
      "us_pelvis",
      "us_abdomen",
      "laparoscopy",
      "vaginal_swab",
      "paracentesis",
    ],
  },
  {
    diagnosis: /ovar|adnexal|endometrio|fibroid/i,
    tests: [
      ...PREGNANCY,
      ...BLEEDING,
      "us_transvaginal",
      "us_pelvis",
      "us_abdomen",
      "laparoscopy",
      "ca125",
      "mri_pelvis",
    ],
  },
  {
    diagnosis: /pelvic inflammatory|\bpid\b|salpingitis|cervicitis/i,
    tests: [
      ...PREGNANCY,
      "vaginal_swab",
      "sti_urine",
      "us_transvaginal",
      "us_pelvis",
      "blood_culture",
      "hiv",
      "syphilis",
      "urine_culture",
    ],
  },
  {
    diagnosis: /pre-?eclampsia|hellp/i,
    tests: ["urine_acr", "coagulation", "urate", "ctg", "ldh"],
  },
  {
    diagnosis: /placent|antepartum|labour|abruption/i,
    tests: [...BLEEDING, "ctg", "us_pelvis", "us_abdomen", "us_transvaginal"],
  },
  { diagnosis: /appendic|diverticul|perforat|peritonitis/i, tests: [...SURGICAL, "blood_culture"] },
  {
    diagnosis: /obstruction|volvulus|hernia|intussusception/i,
    tests: [...SURGICAL, "axr", "abg"],
  },
  { diagnosis: /pancreatitis/i, tests: [...SURGICAL, "abg", "bone_profile", "lipids", "ethanol"] },
  {
    diagnosis: /cholecyst|cholang|biliary|gallstone|bile duct/i,
    tests: [...SURGICAL, "mrcp", "blood_culture"],
  },
  {
    diagnosis: /hepatitis|liver|cirrhosis|jaundice/i,
    tests: ["coagulation", "hepatitis", "us_abdomen", "paracetamol", "ammonia", "paracentesis"],
  },
  {
    diagnosis: /gastroenteritis|food poisoning|diarrhoea|colitis|dysentery/i,
    tests: [
      "stool_culture",
      "stool_cdiff",
      "blood_culture",
      "magnesium",
      "malaria",
      "capillary_ketones",
      "abg",
      "amylase",
      "axr",
      "colonoscopy",
      "fit",
    ],
  },
  {
    diagnosis: /ketoacidosis|\bdka\b|diabet|hyperglyc|hyperosmolar/i,
    tests: [...METABOLIC, ...SEPSIS],
  },
  { diagnosis: /hypoglyc/i, tests: ["cortisol", "ethanol"] },
  {
    diagnosis: /kidney|renal|nephr|hyperkal|uraem/i,
    tests: [
      "us_renal",
      "urine_acr",
      "urine_sodium",
      "urine_culture",
      "abg",
      "ck",
      "bone_profile",
      "ana",
      "anca",
    ],
  },
  {
    diagnosis: /ureter|colic|stone/i,
    tests: ["ct_kub", "us_renal", "urine_culture", "bone_profile", "urate"],
  },
  {
    diagnosis: /urinary|pyeloneph|cystitis|\buti\b/i,
    tests: ["urine_culture", "blood_culture", "us_renal", "bladder_scan"],
  },
  { diagnosis: /torsion|testic|epididym/i, tests: ["us_scrotum", "sti_urine", "urine_culture"] },
  { diagnosis: /sepsis|septic|bacter|abscess|cellulitis/i, tests: [...SEPSIS, "wound_swab"] },
  {
    diagnosis: /malaria|typhoid|dengue|tropical/i,
    tests: ["malaria", "film", "blood_culture", "coagulation", "hiv", "haemolysis_screen", "g6pd"],
  },
  { diagnosis: /\bhiv\b|immunodef/i, tests: ["hiv", "hepatitis", "syphilis", "sputum_tb", "cxr"] },
  {
    diagnosis: /mening|enceph/i,
    tests: ["lumbar_puncture", "ct_head", "mri_brain", "malaria", "hiv", "eeg", ...SEPSIS],
  },
  {
    diagnosis: /stroke|ischaemic attack|\btia\b|intracranial/i,
    tests: [
      "ct_head",
      "mri_brain",
      "ct_angiogram_neck",
      "us_carotid",
      "lipids",
      "hba1c",
      "coagulation",
      "echo",
      "holter",
    ],
  },
  {
    diagnosis: /subarachnoid|haemorrhagic stroke|migraine|headache/i,
    tests: ["ct_head", "lumbar_puncture", "ct_angiogram_neck", "mri_brain", "coagulation", "esr"],
  },
  {
    diagnosis: /seizure|epilep|convulsion/i,
    tests: [
      "ct_head",
      "mri_brain",
      "eeg",
      "bone_profile",
      "magnesium",
      "ethanol",
      "urine_drug_screen",
      "lumbar_puncture",
    ],
  },
  {
    diagnosis: /cord|cauda equina|spinal|disc/i,
    tests: ["mri_spine", "xr_spine", "bladder_scan", "esr"],
  },
  {
    diagnosis: /thyro/i,
    tests: ["tft", "us_thyroid", "bone_profile"],
  },
  { diagnosis: /addison|adrenal/i, tests: ["cortisol", "synacthen", "abg"] },
  {
    diagnosis: /overdose|poison|toxic/i,
    tests: [
      "paracetamol",
      "salicylate",
      "ethanol",
      "urine_drug_screen",
      "abg",
      "coagulation",
      "osmolality",
      "ck",
    ],
  },
  {
    diagnosis: /anaemia|iron|haemoly|sickle/i,
    tests: [
      "film",
      "iron_studies",
      "b12_folate",
      "haemolysis_screen",
      "sickle",
      "g6pd",
      "group_save",
      "crossmatch",
      "coeliac",
      "ogd",
      "colonoscopy",
      "fit",
      "ldh",
    ],
  },
  { diagnosis: /blood loss|haemorrhag|bleed|haemoperiton/i, tests: BLEEDING },
  {
    diagnosis: /leuk|lymphoma|myeloma/i,
    tests: ["film", "bone_marrow", "ldh", "urate", "coagulation"],
  },
  {
    diagnosis: /gout|arthritis|joint/i,
    tests: ["joint_aspiration", "urate", "xr_limb", "esr", "rheumatoid", "blood_culture"],
  },
  {
    diagnosis: /fracture|trauma|injury/i,
    tests: ["xr_limb", "xr_pelvis", "xr_spine", "ct_trauma", "ct_head", ...BLEEDING],
  },
  {
    diagnosis: /lupus|vasculitis|connective/i,
    tests: ["ana", "anca", "esr", "urine_acr", "antiphospholipid"],
  },
];

const TEST_IDS: ReadonlySet<string> = new Set(
  CATALOGUE_ENTRIES.filter((entry) => entry.kind === "investigation").map((entry) => entry.id),
);

/** Test names used above that the catalogue does not have (checked by the tests). */
export function unknownRelevantTests(): string[] {
  return SENSIBLE_TESTS.flatMap(({ tests }) => tests).filter((id) => !TEST_IDS.has(`ix.${id}`));
}

const sensibleCache = new WeakMap<MedicalCase, ReadonlySet<string>>();

/** Every test that is a sensible step in this case. */
export function sensibleTests(caseDefinition: MedicalCase): ReadonlySet<string> {
  const cached = sensibleCache.get(caseDefinition);
  if (cached) return cached;
  const problems = [
    caseDefinition.solution.diagnosis,
    ...caseDefinition.differential.map((diagnosis) => diagnosis.label),
    ...(caseDefinition.clinicalProfile?.conditions ?? []).flatMap(({ id }) =>
      isConditionId(id) ? [CONDITIONS[id].label] : [],
    ),
  ];
  const tests = new Set(
    SENSIBLE_TESTS.filter(({ diagnosis }) => problems.some((text) => diagnosis.test(text)))
      .flatMap(({ tests: ids }) => ids)
      .map((id) => `ix.${id}`),
  );
  // Always worth knowing before imaging or treating a woman who could be pregnant.
  const { age, sex } = caseDefinition.patient;
  if (sex.trim().toLowerCase().startsWith("f") && age >= 12 && age <= 55) {
    for (const id of PREGNANCY) tests.add(`ix.${id}`);
  }
  sensibleCache.set(caseDefinition, tests);
  return tests;
}

/** Whether ordering this unwritten test adds nothing for this patient. */
export function isLowValueTest(entry: Investigation, caseDefinition: MedicalCase): boolean {
  return !entry.routine && !sensibleTests(caseDefinition).has(entry.id);
}
