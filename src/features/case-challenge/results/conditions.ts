import type { EcgPreset } from "../schema.js";
import type { RuntimeVitals } from "../live-results.js";
import type { AnalyteId, PatientFacts } from "./analytes.js";

/*
 * Reusable clinical states. A case lists the ones its patient has
 * (`clinicalProfile`), optionally only once something has happened, and they
 * shape every result the author did not write. They stack: a patient with
 * "early pregnancy" and "acute blood loss" gets both.
 *
 * Each state says only what it changes. Anything left alone stays normal for
 * the patient's age and sex, then responds to their live vital signs.
 */

export interface ConditionContext {
  patient: PatientFacts;
  vitals: RuntimeVitals;
  /** The patient's vital signs on arrival. */
  arrival: RuntimeVitals;
}

type LabEffect = number | string | ((baseline: number, context: ConditionContext) => number);

export interface Condition {
  label: string;
  /** For authors choosing it in the case studio. */
  description: string;
  labs?: Partial<Record<AnalyteId, LabEffect>>;
  /** Reports by investigation id. Several states affecting one scan are read together. */
  reports?: Readonly<Record<string, string>>;
  /** Examination findings by component id. */
  exam?: Readonly<Record<string, string>>;
  ecg?: { preset: EcgPreset; report: string };
}

/** 0 when perfusion is normal, rising to 1 in profound shock. */
export function shock({ vitals }: ConditionContext): number {
  const pressure = (110 - vitals.systolicBp) / 45;
  const index = (vitals.hr / Math.max(40, vitals.systolicBp) - 0.8) / 1.2;
  return Math.min(1, Math.max(0, pressure, vitals.systolicBp < 110 ? index : 0));
}

const LARGE_PE =
  "Large filling defects are seen in both main pulmonary arteries, in keeping with acute pulmonary emboli.";
const FREE_FLUID = "There is a large volume of free fluid in the abdomen and pelvis.";
const TYPE_A_FLAP =
  "An intimal flap arises in the ascending aorta and extends into the descending aorta: type A dissection.";

const CONDITION_DEFINITIONS = {
  /* Circulation */
  acute_blood_loss: {
    label: "Acute blood loss",
    description: "Haemoglobin falls and lactate climbs as blood pressure drops.",
    labs: {
      hb: (base, context) => base - 2.4 - 3.2 * shock(context),
      wbc: (base) => base + 3.5,
      lactate: (base, context) => base + 0.8 + 2.6 * shock(context),
      reticulocytes: 1.4,
    },
    exam: { "ex.head_neck.eyes": "Pale conjunctivae." },
  },
  dehydration: {
    label: "Dehydration",
    description: "Raised urea and creatinine from low fluid volume.",
    labs: {
      urea: (base) => base + 7,
      creatinine: (base) => base * 1.55,
      hb: (base) => base + 0.8,
      urine_sodium: 14,
    },
    reports: {
      "ix.echo":
        "The left ventricle is small and hyperdynamic. The inferior vena cava is collapsed.",
      "ix.pocus_ivc": "The inferior vena cava is small and collapses fully on inspiration.",
    },
    exam: {
      "ex.general.hydration": "Dry mucous membranes, reduced skin turgor and slightly sunken eyes.",
    },
  },
  heart_failure: {
    label: "Heart failure",
    description: "Fluid overload with a weak left ventricle.",
    labs: { nt_probnp: 4200, sodium: (base) => base - 5, creatinine: (base) => base * 1.3 },
    reports: {
      "ix.cxr":
        "Cardiomegaly with upper lobe blood diversion, bilateral perihilar shadowing and small pleural effusions.",
      "ix.echo": "The left ventricle is dilated with an ejection fraction of 30%.",
      "ix.lung_ultrasound":
        "Multiple B-lines are seen in all zones, with small bilateral effusions.",
    },
    exam: {
      "ex.cardiovascular.jvp": "The JVP is raised 5 cm above the sternal angle.",
      "ex.cardiovascular.auscultation": "A third heart sound is heard at {hr} bpm. No murmur.",
      "ex.cardiovascular.oedema": "Pitting oedema to the mid-shins on both sides.",
      "ex.respiratory.auscultation": "Fine crackles are heard at both lung bases.",
    },
  },
  left_ventricular_hypertrophy: {
    label: "Left ventricular hypertrophy",
    description: "A thickened heart from long-standing high blood pressure.",
    labs: { nt_probnp: (base) => base + 180 },
    reports: {
      "ix.echo": "Concentric left ventricular hypertrophy with preserved systolic function.",
    },
    exam: {
      "ex.cardiovascular.palpation": "The apex beat is forceful and sustained, but not displaced.",
      "ex.head_neck.eyes":
        "Fundoscopy shows arteriovenous nipping and silver wiring. The discs are sharp.",
    },
    ecg: {
      preset: "lvh_strain",
      report:
        "{rhythm} at {hr} bpm with left ventricular hypertrophy by voltage criteria and lateral strain. No regional ST elevation.",
    },
  },
  myocardial_injury: {
    label: "Mild myocardial injury",
    description: "A small, non-specific troponin rise from strain on the heart.",
    labs: { troponin: 42 },
  },
  inferior_stemi: {
    label: "Inferior STEMI",
    description: "Acute blockage of the right coronary artery.",
    labs: { troponin: 860, ck: 720, wbc: (base) => base + 3 },
    reports: {
      "ix.echo": "The inferior wall of the left ventricle is hypokinetic.",
      "ix.coronary_angiogram":
        "The mid right coronary artery is occluded. The left system is patent.",
      "ix.ct_coronary": "The mid right coronary artery is occluded.",
    },
    ecg: {
      preset: "inferior_stemi",
      report:
        "{rhythm} at {hr} bpm with ST elevation in II, III and aVF and reciprocal depression in I and aVL.",
    },
  },
  atrial_fibrillation: {
    label: "Atrial fibrillation",
    description: "An irregularly irregular rhythm.",
    exam: { "ex.cardiovascular.pulse": "Irregularly irregular pulse at about {hr} bpm." },
    ecg: {
      preset: "af_rapid",
      report: "Atrial fibrillation with a ventricular rate of about {hr} bpm. No acute ST change.",
    },
  },
  aortic_dissection_type_a: {
    label: "Type A aortic dissection",
    description: "A tear in the ascending aorta, visible on aortic imaging.",
    labs: { d_dimer: 2900, crp: 14 },
    reports: {
      "ix.cxr": "The superior mediastinum is widened and the aortic contour is indistinct.",
      "ix.ct_aorta": TYPE_A_FLAP,
      "ix.ct_chest": TYPE_A_FLAP,
      "ix.mr_aorta": TYPE_A_FLAP,
      "ix.toe":
        "An intimal flap is seen in the ascending aorta with moderate aortic regurgitation.",
      "ix.echo": "The aortic root is dilated with moderate aortic regurgitation.",
      "ix.ctpa":
        "No pulmonary embolus. An intimal flap is visible in the ascending aorta: dedicated aortic imaging is advised.",
      "ix.ct_abdomen":
        "The abdominal organs are normal. An intimal flap is visible at the top of the scan, in the lower thoracic aorta.",
      "ix.us_aorta": "The abdominal aorta is normal in calibre. This scan does not show the chest.",
      "ix.ct_angiogram_neck":
        "The dissection flap extends into the origin of the left subclavian artery. The carotid arteries fill normally.",
      "ix.coronary_angiogram":
        "The catheter cannot be passed safely into the aortic root. The coronary arteries were not shown.",
    },
  },
  pericardial_effusion: {
    label: "Pericardial effusion",
    description: "Fluid around the heart, with low ECG voltages.",
    reports: {
      "ix.echo":
        "There is a moderate pericardial effusion with right ventricular diastolic collapse.",
      "ix.cxr": "The heart shadow is enlarged.",
      "ix.fast": "There is fluid around the heart.",
      "ix.toe": "There is a moderate pericardial effusion.",
    },
    exam: {
      "ex.cardiovascular.jvp": "The JVP is raised.",
      "ex.cardiovascular.auscultation": "Heart sounds are quiet and distant at {hr} bpm.",
      "ex.cardiovascular.palpation": "The apex beat is difficult to feel.",
    },
    ecg: {
      preset: "lvh_effusion",
      report:
        "{rhythm} at {hr} bpm with low QRS voltages and beat-to-beat alternans. No regional ST elevation.",
    },
  },

  /* Clots */
  pulmonary_embolism: {
    label: "Pulmonary embolism",
    description: "Clot in the lung arteries, seen on CT and lung perfusion scans.",
    labs: { d_dimer: 3480, troponin: 28, nt_probnp: 640, ldh: (base) => base + 70 },
    reports: {
      "ix.ctpa": LARGE_PE,
      "ix.ct_chest": `${LARGE_PE} The lungs are clear.`,
      "ix.vq":
        "Several large perfusion defects with normal ventilation: high probability of pulmonary embolism.",
      "ix.lung_ultrasound":
        "Normal lung sliding with no consolidation. A small wedge-shaped subpleural defect is seen on the left.",
    },
    ecg: {
      preset: "pe_early",
      report:
        "{rhythm} at {hr} bpm. Subtle T-wave inversion in V1 only and no ST elevation: non-specific.",
    },
  },
  right_heart_strain: {
    label: "Right heart strain",
    description: "The right ventricle is failing against a sudden rise in pressure.",
    labs: { troponin: 64, nt_probnp: 2450 },
    reports: {
      "ix.echo":
        "The right ventricle is dilated and hypokinetic with a flattened septum. Left ventricular function is normal.",
      "ix.toe": "The right ventricle is dilated. The aorta is normal.",
    },
    exam: {
      "ex.cardiovascular.jvp": "The JVP is raised.",
      "ex.cardiovascular.palpation": "There is a left parasternal heave.",
      "ex.cardiovascular.auscultation":
        "The second heart sound is loud over the pulmonary area at {hr} bpm.",
    },
    ecg: {
      preset: "pe_rv_strain",
      report:
        "{rhythm} at {hr} bpm with an S1Q3T3 pattern, incomplete right bundle branch block and T-wave inversion in V1 to V4.",
    },
  },
  deep_vein_thrombosis: {
    label: "Leg vein thrombosis",
    description: "A clot in the left popliteal vein.",
    labs: { d_dimer: (base) => Math.max(base, 2100) },
    reports: {
      "ix.us_doppler_leg": "The left popliteal vein is non-compressible with visible thrombus.",
    },
    exam: {
      "ex.vascular.calves": "The left calf is slightly swollen and tender along the deep veins.",
    },
  },

  /* Metabolic */
  diabetes: {
    label: "Uncontrolled diabetes",
    description: "High glucose with a raised HbA1c.",
    labs: { glucose: 17.5, hba1c: 96 },
  },
  ketoacidosis: {
    label: "Diabetic ketoacidosis",
    description: "Severe acidosis with high glucose and ketones.",
    labs: {
      glucose: 27.8,
      hba1c: 112,
      ketones: 5.8,
      bicarbonate: 7,
      ph: 7.08,
      paco2: 2.4,
      sodium: 131,
      potassium: 5.4,
      chloride: 99,
      phosphate: 1.62,
      wbc: 15.6,
      triglycerides: 3.4,
    },
    exam: {
      "ex.general.appearance": "Drowsy, with deep, sighing breaths. No jaundice or cyanosis.",
      "ex.mental_state.mood": "Quiet and cooperative. Speech is slow.",
      "ex.mental_state.cognition": "Orientated, but slow to answer and easily distracted.",
    },
  },
  type_1_diabetes: {
    label: "Autoimmune diabetes",
    description: "Positive pancreatic antibodies.",
    labs: { islet_antibodies: "Positive" },
  },
  acute_kidney_injury: {
    label: "Acute kidney injury",
    description: "A sharp fall in kidney function.",
    labs: {
      creatinine: 310,
      urea: 22,
      potassium: 5.7,
      bicarbonate: 17,
      phosphate: 1.9,
    },
  },
  hyperkalaemia: {
    label: "Severe hyperkalaemia",
    description: "Dangerous potassium with ECG changes.",
    labs: { potassium: 7.1 },
    ecg: {
      preset: "hyperkalaemia",
      report: "Tall, peaked T waves, flattened P waves and a broad QRS at {hr} bpm.",
    },
  },
  thyrotoxicosis: {
    label: "Overactive thyroid",
    description: "High thyroxine with suppressed TSH.",
    labs: { tsh: 0, free_t4: 58 },
    reports: { "ix.us_thyroid": "The thyroid is diffusely enlarged with increased blood flow." },
    exam: { "ex.head_neck.thyroid": "A smooth, diffuse goitre with a bruit." },
  },
  hypothyroidism: {
    label: "Underactive thyroid",
    description: "Low thyroxine with raised TSH.",
    labs: { tsh: 38, free_t4: 4, cholesterol: 7.2 },
  },

  /* Pregnancy */
  early_pregnancy: {
    label: "Early pregnancy",
    description: "Positive pregnancy tests. Says nothing about where the pregnancy is.",
    labs: { hcg: 4820 },
  },
  ectopic_pregnancy: {
    label: "Tubal ectopic pregnancy",
    description: "A pregnancy outside the uterus, seen on pelvic ultrasound.",
    labs: { hcg: 4820 },
    reports: {
      "ix.us_transvaginal":
        "The uterus is empty. A 3 cm mass containing a gestational sac lies in the right adnexa, separate from the ovary.",
      "ix.us_pelvis": "The uterus is empty. A complex mass is seen in the right adnexa.",
      "ix.ct_abdomen": "A 3 cm right adnexal mass is seen. The appendix is normal.",
      "ix.mri_pelvis": "A right tubal mass with a gestational sac. The uterus is empty.",
      "ix.laparoscopy":
        "A ruptured pregnancy is seen in the right fallopian tube, with active bleeding.",
    },
  },
  haemoperitoneum: {
    label: "Blood in the abdomen",
    description: "Free fluid on ultrasound and CT.",
    reports: {
      "ix.fast": "Free fluid is seen between the liver and right kidney, and in the pelvis.",
      "ix.us_abdomen": `${FREE_FLUID} The liver, gallbladder and kidneys look normal.`,
      "ix.us_pelvis": FREE_FLUID,
      "ix.us_transvaginal": "There is free fluid in the pouch of Douglas.",
      "ix.ct_abdomen": FREE_FLUID,
      "ix.paracentesis": "Aspiration yields blood that does not clot.",
    },
    exam: {
      "ex.abdominal.inspection": "The abdomen is mildly distended. No scars or bruising.",
      "ex.abdominal.auscultation": "Bowel sounds are quiet.",
      "ex.abdominal.percussion": "Dull in both flanks.",
    },
  },

  /* Infection */
  bacterial_infection: {
    label: "Bacterial infection",
    description: "Raised white cells and inflammatory markers.",
    labs: { wbc: 17.2, crp: 148, procalcitonin: 3.4, esr: 58, platelets: (base) => base + 90 },
  },
  sepsis: {
    label: "Sepsis with bacteraemia",
    description: "Infection in the blood with poor perfusion.",
    labs: {
      wbc: 21.4,
      crp: 212,
      procalcitonin: 12.6,
      lactate: (base, context) => base + 1.8 + 2 * shock(context),
      creatinine: (base) => base * 1.5,
      platelets: (base) => base - 90,
    },
    reports: {
      "ix.blood_culture": "Gram-negative rods seen in both bottles. Identification to follow.",
    },
  },
  pneumonia: {
    label: "Pneumonia",
    description: "Right lower lobe consolidation.",
    labs: { wbc: 16.4, crp: 164, procalcitonin: 2.8 },
    reports: {
      "ix.cxr": "Consolidation in the right lower zone with air bronchograms. No effusion.",
      "ix.ct_chest": "Consolidation of the right lower lobe.",
      "ix.lung_ultrasound": "Consolidation with air bronchograms at the right base.",
      "ix.sputum_culture": "Gram-positive diplococci seen. Culture to follow.",
    },
    exam: {
      "ex.respiratory.percussion": "Dull at the right base.",
      "ex.respiratory.auscultation": "Bronchial breathing and coarse crackles at the right base.",
    },
  },
  urinary_infection: {
    label: "Urinary tract infection",
    description: "White cells and nitrites in the urine.",
    labs: {
      urine_leucocytes: "3+ with nitrites",
      urine_blood: "1+",
      crp: 86,
      wbc: 14.1,
    },
    reports: { "ix.urine_culture": "More than 100 white cells/mm³. Growth of coliforms." },
  },
  malaria: {
    label: "Malaria",
    description: "Falciparum parasites on film.",
    labs: {
      malaria: "Positive: P. falciparum",
      platelets: 74,
      hb: (base) => base - 2.6,
      bilirubin: 46,
      crp: 118,
      ldh: 510,
    },
  },
  meningitis: {
    label: "Bacterial meningitis",
    description: "Neck stiffness with abnormal spinal fluid.",
    labs: {
      wbc: 19.2,
      crp: 186,
      csf_pressure: 31,
      csf_white_cells: 1840,
      csf_protein: 2.4,
      csf_glucose: 1.1,
      csf_gram: "Gram-negative diplococci",
    },
    exam: { "ex.neurological.meningism": "Marked neck stiffness. Kernig's sign is positive." },
  },
  gastroenteritis: {
    label: "Gastroenteritis",
    description: "An infected stool sample with mild dehydration.",
    labs: { urea: (base) => base + 2.5, potassium: (base) => base - 0.6, crp: 24 },
    reports: { "ix.stool_culture": "White cells seen. Culture to follow." },
  },

  /* Abdomen and chest */
  appendicitis: {
    label: "Appendicitis",
    description: "An inflamed appendix on imaging.",
    labs: { wbc: 15.1, crp: 74 },
    reports: {
      "ix.us_abdomen": "A non-compressible, 9 mm appendix with surrounding fluid.",
      "ix.ct_abdomen": "The appendix is dilated to 11 mm with surrounding fat stranding.",
      "ix.laparoscopy": "The appendix is inflamed.",
    },
    exam: {
      "ex.abdominal.palpation":
        "Tender with guarding in the right iliac fossa. Rovsing's sign is positive.",
    },
  },
  pancreatitis: {
    label: "Pancreatitis",
    description: "Very high amylase and lipase.",
    labs: { amylase: 1240, lipase: 2150, crp: 132, wbc: 15.8, calcium: 2.08 },
    reports: { "ix.ct_abdomen": "The pancreas is swollen with surrounding fat stranding." },
    exam: { "ex.abdominal.palpation": "Marked epigastric tenderness with guarding." },
  },
  biliary_obstruction: {
    label: "Bile duct obstruction",
    description: "Jaundice with a dilated bile duct.",
    labs: { bilirubin: 128, alp: 460, alt: 142 },
    reports: {
      "ix.us_abdomen": "The common bile duct is dilated to 11 mm. Gallstones are present.",
      "ix.mrcp": "A stone is seen in the distal common bile duct.",
    },
  },
  hepatitis: {
    label: "Acute hepatitis",
    description: "Very high liver enzymes.",
    labs: { alt: 1860, bilirubin: 92, inr: 1.5, alp: 168 },
  },
  airflow_obstruction: {
    label: "Airflow obstruction",
    description: "Asthma or COPD: low peak flow and wheeze.",
    reports: {
      "ix.peak_flow": "Best of three: 45% of predicted.",
      "ix.spirometry": "FEV₁/FVC ratio 0.54: obstructive pattern.",
      "ix.cxr": "The lungs are hyperinflated. No consolidation or pneumothorax.",
    },
    exam: {
      "ex.respiratory.auscultation":
        "Widespread expiratory wheeze with a prolonged expiratory phase.",
    },
  },
  pneumothorax: {
    label: "Pneumothorax",
    description: "Air around the left lung.",
    reports: {
      "ix.cxr": "A left pneumothorax with a 3 cm rim of air. The mediastinum is central.",
      "ix.ct_chest": "A large left pneumothorax.",
      "ix.lung_ultrasound": "Lung sliding is absent on the left.",
    },
    exam: {
      "ex.respiratory.percussion": "Hyper-resonant on the left.",
      "ex.respiratory.auscultation": "Breath sounds are reduced on the left.",
    },
  },

  /* Blood and brain */
  iron_deficiency: {
    label: "Iron deficiency anaemia",
    description: "Low haemoglobin with small red cells.",
    labs: {
      hb: 7.9,
      mcv: 68,
      ferritin: 6,
      transferrin_saturation: 7,
      film: "Small, pale red cells and pencil cells",
    },
  },
  haemolysis: {
    label: "Haemolysis",
    description: "Red cells breaking down.",
    labs: {
      hb: 7.4,
      bilirubin: 62,
      ldh: 780,
      haptoglobin: 0.1,
      reticulocytes: 9.8,
      film: "Fragmented and polychromatic red cells",
    },
  },
  ischaemic_stroke: {
    label: "Ischaemic stroke",
    description: "A left middle cerebral artery stroke.",
    reports: {
      "ix.ct_head": "No haemorrhage. Early loss of grey-white distinction in the left insula.",
      "ix.mri_brain": "Restricted diffusion in the left middle cerebral artery territory.",
      "ix.ct_angiogram_neck": "The left middle cerebral artery is occluded.",
    },
    exam: {
      "ex.neurological.motor": "Right arm and leg weakness, power 2/5, with reduced sensation.",
    },
  },
  subarachnoid_haemorrhage: {
    label: "Subarachnoid haemorrhage",
    description: "Blood around the brain.",
    labs: { csf_red_cells: 24000, csf_protein: 0.9 },
    reports: {
      "ix.ct_head": "Blood is seen in the basal cisterns and Sylvian fissures.",
      "ix.ct_angiogram_neck": "A 6 mm aneurysm arises from the anterior communicating artery.",
    },
    exam: { "ex.neurological.meningism": "Neck stiffness is present." },
  },
} satisfies Record<string, Condition>;

export type ConditionId = keyof typeof CONDITION_DEFINITIONS;

export const CONDITIONS: Readonly<Record<ConditionId, Condition>> = CONDITION_DEFINITIONS;
export const CONDITION_IDS = Object.keys(CONDITION_DEFINITIONS) as ConditionId[];

export function isConditionId(id: string): id is ConditionId {
  return Object.hasOwn(CONDITION_DEFINITIONS, id);
}
