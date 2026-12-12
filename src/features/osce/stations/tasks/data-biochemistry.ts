import type { OsceTaskStation } from "../../task-schema.js";
import { question } from "../authoring.js";
import { DATA_CRITERIA, DATA_SECTIONS, DR_AMBROSE_ACTOR, lab, rubricItem } from "./authoring.js";

export const ACUTE_KIDNEY_INJURY_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_007",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Renal Function: Diarrhoea and Vomiting",
  setting: "Medical admissions unit",
  scenario: {
    specialty: "Medicine",
    system: "Renal",
    difficulty: "intermediate",
    summary:
      "A 74-year-old woman on several regular medicines has three days of diarrhoea and vomiting. Interpret her renal function against her baseline, stage the injury and make her medicines safe.",
    objectives: [
      "Compare creatinine with baseline and stage acute kidney injury",
      "Identify a pre-renal cause and contributing medicines",
      "Plan fluids, medicine review and monitoring",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mrs Rahab Muthoni, aged 74, has had diarrhoea and vomiting for three days and has passed very little urine. She takes lisinopril, metformin and ibuprofen bought for knee pain. Her results, observations and baseline creatinine are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the renal function and plan management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Her bloods are back. What do you make of them?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Renal function",
  materials: [
    {
      id: "chemistry",
      kind: "lab_table",
      title: "Blood results today",
      rows: [
        lab("Sodium", "131", "mmol/L", "135–145", "low"),
        lab("Potassium", "5.9", "mmol/L", "3.5–5.0", "high"),
        lab("Urea", "24.8", "mmol/L", "2.5–7.8", "high"),
        lab("Creatinine", "245", "µmol/L", "45–90", "high"),
        lab("Creatinine (3 months ago)", "78", "µmol/L", "45–90"),
        lab("Bicarbonate", "17", "mmol/L", "22–29", "low"),
        lab("Glucose", "7.2", "mmol/L", "4.0–7.8"),
        lab("Lactate (venous)", "2.4", "mmol/L", "0.5–2.0", "high"),
        lab("Haemoglobin", "14.6", "g/dL", "12.0–16.0"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "urine",
      kind: "lab_table",
      title: "Urinalysis",
      rows: [
        lab("Specific gravity", "1.030", "", "1.005–1.030"),
        lab("Protein", "Negative", "", "Negative"),
        lab("Blood", "Negative", "", "Negative"),
        lab("Leucocytes", "Negative", "", "Negative"),
        lab("Nitrites", "Negative", "", "Negative"),
      ],
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "108/min", flag: "abnormal" },
        { label: "Blood pressure", value: "96/58 mmHg (usually about 150/85)", flag: "abnormal" },
        { label: "Capillary refill", value: "4 seconds", flag: "abnormal" },
        { label: "Urine output", value: "About 300 mL in the past 24 hours", flag: "critical" },
        { label: "Temperature", value: "37.2 °C", flag: "normal" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "What is her baseline?",
      "Always compare creatinine with a baseline; the rise, not the single value, defines AKI.",
    ),
    DATA_SECTIONS.abnormalities(
      "Creatinine, urea, potassium, bicarbonate — and the urine.",
      "Creatinine has trebled, urea is disproportionately high, potassium is raised and bicarbonate low; the urine is concentrated and bland.",
    ),
    DATA_SECTIONS.interpretation(
      "How many times baseline?",
      "245/78 ≈ 3.1 × baseline, with oliguria: KDIGO stage 3 AKI, most likely pre-renal from fluid loss, worsened by ACE inhibitor and NSAID.",
    ),
    DATA_SECTIONS.significance(
      "Which of her medicines are now dangerous?",
      "Hyperkalaemia, metformin accumulation with lactic acidosis, and further injury from the ACE inhibitor and NSAID.",
    ),
    DATA_SECTIONS.next(
      "Fluids, medicines, monitoring.",
      "IV crystalloid with reassessment, withhold lisinopril, ibuprofen and metformin, strict fluid balance, ECG, and repeat U&E within hours.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "aki_baseline",
        "systematic",
        "review",
        "Compares the creatinine with her baseline",
        1,
        "Explicitly compares 245 with the baseline of 78.",
        {
          prompt: "What should you do first with the creatinine result?",
          type: "single",
          options: [
            ["baseline", "Compare it with her previous (baseline) creatinine", true],
            ["range_only", "Compare it only with the laboratory reference range", false],
            ["egfr_only", "Use the eGFR alone", false],
          ],
          explanation:
            "AKI is defined by change from baseline; eGFR is unreliable when creatinine is changing.",
        },
      ),
      rubricItem(
        "aki_abnormal",
        "abnormalities",
        "abnormalities",
        "Identifies raised creatinine and urea, hyperkalaemia and low bicarbonate",
        3,
        "Creatinine 245 (from 78), urea 24.8, K⁺ 5.9, HCO₃⁻ 17, mild hyponatraemia, lactate 2.4.",
        {
          prompt: "Which abnormalities are present? Select all that apply.",
          type: "multi",
          options: [
            ["creat", "Creatinine has risen about threefold", true],
            ["urea", "Urea is raised out of proportion", true],
            ["k", "Potassium is raised", true],
            ["bicarb", "Bicarbonate is low", true],
            ["hb_low", "Haemoglobin is low", false],
          ],
          explanation:
            "A disproportionately high urea suggests dehydration. Haemoglobin is high-normal, consistent with haemoconcentration.",
        },
      ),
      rubricItem(
        "aki_urine",
        "abnormalities",
        "abnormalities",
        "Notes concentrated urine without blood or protein, and signs of hypovolaemia",
        1,
        "SG 1.030, dipstick bland; tachycardia, relative hypotension, prolonged capillary refill, oliguria.",
        {
          prompt: "What do the urinalysis and observations suggest?",
          type: "single",
          options: [
            ["prerenal", "Concentrated, bland urine with hypovolaemia: a pre-renal picture", true],
            ["gn", "Glomerulonephritis", false],
            ["uti", "Urinary tract infection", false],
          ],
          explanation:
            "Blood and protein on dipstick would point to a glomerular cause; here the kidneys are conserving water.",
        },
      ),
      rubricItem(
        "aki_stage",
        "diagnosis",
        "interpretation",
        "Diagnoses KDIGO stage 3 acute kidney injury, most likely pre-renal",
        3,
        "Creatinine ≥ 3 × baseline and urine output < 0.3 mL/kg/h for 24 h: stage 3; pre-renal from GI losses with ACEi/NSAID.",
        {
          prompt: "What is the diagnosis and stage?",
          type: "single",
          options: [
            ["stage3", "Acute kidney injury, KDIGO stage 3, most likely pre-renal", true],
            ["stage1", "Acute kidney injury, KDIGO stage 1", false],
            ["ckd", "Chronic kidney disease", false],
            ["obstruction", "Post-renal obstruction", false],
          ],
          explanation:
            "Stage 3 is creatinine ≥ 3 times baseline (or ≥ 354 µmol/L), urine output < 0.3 mL/kg/h for 24 hours, or need for dialysis. A normal creatinine three months ago excludes CKD.",
        },
      ),
      rubricItem(
        "aki_drugs",
        "significance",
        "significance",
        "Identifies how her medicines contribute and create risk",
        3,
        "Lisinopril and ibuprofen reduce renal perfusion pressure; metformin accumulates (lactic acidosis); ACEi worsens hyperkalaemia.",
        {
          prompt: "Which statements about her medicines are correct? Select all that apply.",
          type: "multi",
          options: [
            [
              "acei",
              "Lisinopril reduces glomerular filtration when she is dry and raises potassium",
              true,
            ],
            ["nsaid", "Ibuprofen reduces kidney blood flow", true],
            ["metformin", "Metformin can accumulate and cause lactic acidosis", true],
            ["protective", "Lisinopril protects the kidneys during dehydration", false],
          ],
          explanation:
            "The 'triple whammy' of dehydration, ACE inhibitor and NSAID is a classic cause of AKI.",
        },
      ),
      rubricItem(
        "aki_stop",
        "next_steps",
        "next",
        "Withholds lisinopril, ibuprofen and metformin",
        3,
        "Withhold ACEi, NSAID and metformin (sick-day rules) until renal function recovers.",
        {
          prompt: "What should happen to her regular medicines?",
          type: "single",
          options: [
            ["withhold", "Withhold lisinopril, ibuprofen and metformin for now", true],
            [
              "continue",
              "Continue all regular medicines",
              false,
              "Continuing an ACE inhibitor, NSAID and metformin worsens AKI, hyperkalaemia and lactic acidosis.",
            ],
            ["metformin_only", "Stop only the metformin", false],
          ],
          explanation:
            "Nephrotoxic and renally cleared drugs should be held, then restarted cautiously when she is well.",
        },
        true,
      ),
      rubricItem(
        "aki_fluids_monitor",
        "next_steps",
        "next",
        "Gives IV fluid with reassessment, and monitors fluid balance, potassium and renal function",
        3,
        "Crystalloid bolus (e.g. 500 mL) with reassessment; strict fluid balance/urine output; ECG for K⁺; repeat U&E within 6–12 h; ultrasound if no improvement.",
        {
          prompt: "Which further steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["fluids", "IV crystalloid boluses with reassessment after each", true],
            ["balance", "Strict fluid balance and hourly urine output", true],
            ["ecg", "An ECG and repeat potassium", true],
            ["repeat", "Repeat renal function within hours", true],
            ["contrast", "A contrast CT scan of the abdomen today", false],
          ],
          explanation:
            "Restore volume carefully and monitor response. Iodinated contrast is a further renal insult and is not needed.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "aki_sick_day",
      "Which medicines are usually paused during a dehydrating illness? Select all that apply.",
      "multi",
      [
        ["acei", "ACE inhibitors and angiotensin receptor blockers", true],
        ["diuretics", "Diuretics", true],
        ["metformin", "Metformin", true],
        ["nsaids", "NSAIDs", true],
        ["paracetamol", "Paracetamol", false],
      ],
      "'Sick-day rules' (sometimes remembered as SADMANS) reduce the risk of AKI and its complications.",
      { focus: "management" },
    ),
    question(
      "aki_rrt",
      "Which are indications for urgent renal replacement therapy? Select all that apply.",
      "multi",
      [
        ["k", "Hyperkalaemia not responding to medical treatment", true],
        ["acidosis", "Severe metabolic acidosis", true],
        ["overload", "Fluid overload not responding to diuretics", true],
        ["uraemia", "Uraemic pericarditis or encephalopathy", true],
        ["creat", "Creatinine above 200 µmol/L on its own", false],
      ],
      "Indications are clinical and biochemical complications, not a creatinine threshold.",
      { focus: "safety" },
    ),
    question(
      "aki_bland",
      "What does a dipstick without blood or protein suggest in AKI?",
      "single",
      [
        [
          "not_gn",
          "Glomerulonephritis is unlikely; consistent with pre-renal injury or tubular injury",
          true,
        ],
        ["gn", "Glomerulonephritis", false],
        ["normal", "That the kidneys are normal", false],
      ],
      "Blood and protein suggest glomerular disease and need urgent further tests; their absence makes it unlikely.",
      { focus: "interpretation" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Creatinine 245 µmol/L from a baseline of 78 (×3.1)",
      "Urea 24.8; potassium 5.9; bicarbonate 17",
      "Oliguria, tachycardia and relative hypotension",
      "Concentrated, bland urine",
    ],
    diagnosis:
      "KDIGO stage 3 pre-renal acute kidney injury from gastrointestinal losses, worsened by ACE inhibitor and NSAID, with metformin accumulation risk",
    safetyPriorities: [
      "Withhold lisinopril, ibuprofen and metformin",
      "Monitor potassium and fluid balance closely",
    ],
  },
};

export const HYPONATRAEMIA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_008",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Electrolytes: Confusion in a Smoker",
  setting: "Medical ward",
  scenario: {
    specialty: "Medicine",
    system: "Endocrine",
    difficulty: "advanced",
    summary:
      "A 66-year-old long-term smoker has two weeks of confusion. Interpret his sodium, osmolalities and urine sodium, find the cause and correct it safely.",
    objectives: [
      "Assess hyponatraemia using volume status, serum and urine osmolality and urine sodium",
      "Recognise SIADH and a likely underlying cause",
      "Avoid over-rapid correction",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Gideon Kamau, aged 66, has smoked 30 cigarettes a day for 40 years. He has two weeks of lethargy and confusion, a cough and weight loss. He appears clinically euvolaemic and is not on diuretics. His results are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the results and outline safe management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "His sodium is very low. Talk me through the results.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Hyponatraemia",
  materials: [
    {
      id: "chemistry",
      kind: "lab_table",
      title: "Blood results",
      rows: [
        lab("Sodium", "118", "mmol/L", "135–145", "critical"),
        lab("Potassium", "4.0", "mmol/L", "3.5–5.0"),
        lab("Urea", "2.4", "mmol/L", "2.5–7.8", "low"),
        lab("Creatinine", "60", "µmol/L", "60–110"),
        lab("Glucose", "5.4", "mmol/L", "4.0–7.8"),
        lab("Serum osmolality", "248", "mOsm/kg", "275–295", "low"),
        lab("TSH", "2.1", "mU/L", "0.4–4.0"),
        lab("Cortisol (9 a.m.)", "480", "nmol/L", "> 450 makes deficiency unlikely"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "urine",
      kind: "lab_table",
      title: "Paired urine",
      rows: [
        lab("Urine osmolality", "520", "mOsm/kg", "Interpret with serum"),
        lab("Urine sodium", "58", "mmol/L", "Interpret with volume status"),
      ],
    },
    {
      id: "summary",
      kind: "text",
      title: "Clinical summary",
      paragraphs: [
        "Man, 66. Two weeks of lethargy, confusion and a cough; 5 kg weight loss. GCS 14 (disorientated), no vomiting or seizures.",
        "Clinically euvolaemic: moist mucous membranes, no oedema, JVP normal. Takes amlodipine only; no diuretics, antidepressants or anticonvulsants; drinks little alcohol.",
        "Chest radiograph report: a right hilar mass.",
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Check the glucose and the serum osmolality before anything else.",
      "Confirm true hypotonic hyponatraemia (low serum osmolality, normal glucose), then assess volume status.",
    ),
    DATA_SECTIONS.abnormalities(
      "Compare urine with serum.",
      "Sodium 118 with low serum osmolality, but urine osmolality 520 and urine sodium 58: inappropriately concentrated urine.",
    ),
    DATA_SECTIONS.interpretation(
      "Euvolaemic, concentrated urine, high urine sodium — what else must be excluded?",
      "SIADH, once hypothyroidism, adrenal insufficiency and diuretics are excluded; the hilar mass suggests small-cell lung cancer.",
    ),
    DATA_SECTIONS.significance(
      "How symptomatic is he, and what is the danger of treatment?",
      "Moderately severe symptoms (confusion) with risk of seizures; over-rapid correction risks osmotic demyelination.",
    ),
    DATA_SECTIONS.next(
      "How fast may the sodium rise?",
      "Senior and HDU input, cautious correction (no more than 10 mmol/L in 24 hours, 8 if high risk), frequent sodium checks, fluid restriction, and investigation of the mass.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "na_approach",
        "systematic",
        "review",
        "Confirms hypotonic hyponatraemia and assesses volume status",
        1,
        "Checks serum osmolality/glucose (true hypotonic) and uses volume status in the algorithm.",
        {
          prompt: "How should you approach this hyponatraemia?",
          type: "single",
          options: [
            [
              "algorithm",
              "Confirm low serum osmolality, assess volume status, then interpret urine osmolality and sodium",
              true,
            ],
            ["saline", "Give normal saline first and see what happens", false],
            ["sodium_only", "Treat the sodium number alone", false],
          ],
          explanation:
            "Hyperglycaemia and other osmoles cause non-hypotonic hyponatraemia; volume status separates the main causes.",
        },
      ),
      rubricItem(
        "na_abnormal",
        "abnormalities",
        "abnormalities",
        "Identifies severe hyponatraemia, low serum osmolality, and inappropriately concentrated urine with high urine sodium",
        3,
        "Na 118, serum osm 248, urine osm 520 (> 100, inappropriately concentrated), urine Na 58 (> 30).",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["na", "Severe hyponatraemia (118 mmol/L)", true],
            ["sosm", "Low serum osmolality", true],
            ["uosm", "Urine osmolality inappropriately high for the serum", true],
            ["una", "Urine sodium above 30 mmol/L", true],
            ["glucose", "Hyperglycaemia", false],
          ],
          explanation:
            "With a low serum osmolality, the kidneys should excrete dilute urine (osmolality < 100). Concentrated urine means ADH is acting.",
        },
      ),
      rubricItem(
        "na_exclusions",
        "abnormalities",
        "abnormalities",
        "Notes normal thyroid function and cortisol, and no diuretics",
        1,
        "TSH normal, 9 a.m. cortisol adequate, no diuretics.",
        {
          prompt: "Which causes have been excluded by the results and history?",
          type: "single",
          options: [
            ["excluded", "Hypothyroidism, adrenal insufficiency and diuretic use", true],
            ["none", "None; SIADH cannot be diagnosed without more tests", false],
            ["renal", "Renal failure is the cause", false],
          ],
          explanation:
            "SIADH is a diagnosis of exclusion: euvolaemia, normal thyroid and adrenal function, and no diuretics.",
        },
      ),
      rubricItem(
        "na_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses SIADH, probably due to small-cell lung cancer",
        3,
        "Euvolaemic hypotonic hyponatraemia with concentrated urine and high urine Na: SIADH; hilar mass in a heavy smoker suggests small-cell carcinoma.",
        {
          prompt: "What is the most likely diagnosis?",
          type: "single",
          options: [
            ["siadh_sclc", "SIADH, most likely due to small-cell lung cancer", true],
            ["hypovolaemic", "Hypovolaemic hyponatraemia from vomiting", false],
            ["polydipsia", "Primary polydipsia", false],
            ["heart_failure", "Hyponatraemia from heart failure", false],
          ],
          explanation:
            "Primary polydipsia gives very dilute urine (osmolality < 100). Hypovolaemia and heart failure give a low urine sodium and abnormal volume status.",
        },
      ),
      rubricItem(
        "na_severity",
        "significance",
        "significance",
        "Recognises moderately severe symptoms and the risk of seizures",
        2,
        "Confusion is a moderately severe symptom; risk of seizures, coma; needs urgent senior/HDU management.",
        {
          prompt: "How severe is this?",
          type: "single",
          options: [
            [
              "moderate_severe",
              "Severe biochemically with moderately severe symptoms; risk of seizures, so manage urgently with senior input",
              true,
            ],
            ["mild", "Mild; outpatient follow-up", false],
          ],
          explanation:
            "Severe symptoms (vomiting, seizures, reduced consciousness) need urgent hypertonic saline. Confusion warrants close monitoring and careful treatment per protocol.",
        },
      ),
      rubricItem(
        "na_rate",
        "next_steps",
        "next",
        "Limits correction to no more than 10 mmol/L in 24 hours, with frequent monitoring",
        3,
        "Target rise ≤ 10 mmol/L in 24 h (≤ 8 if high risk); sodium every 4–6 h initially; hypertonic saline only per protocol for severe symptoms.",
        {
          prompt: "How fast should the sodium be corrected?",
          type: "single",
          options: [
            [
              "slow",
              "No more than 10 mmol/L in the first 24 hours, checking sodium every few hours",
              true,
            ],
            [
              "fast",
              "Back to normal within 24 hours",
              false,
              "Over-rapid correction of chronic hyponatraemia can cause osmotic demyelination.",
            ],
          ],
          explanation:
            "Chronic hyponatraemia (more than 48 hours) must be corrected slowly; the brain has adapted.",
        },
        true,
      ),
      rubricItem(
        "na_treatment",
        "next_steps",
        "next",
        "Restricts fluid and investigates the hilar mass",
        2,
        "Fluid restriction (e.g. 500–1000 mL/day); avoid 0.9% saline in SIADH; CT chest and tissue diagnosis; treat the cause.",
        {
          prompt: "Which further steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["restrict", "Fluid restriction", true],
            ["ct", "CT chest and a plan for tissue diagnosis", true],
            ["no_saline", "Avoid 0.9% saline, which can lower sodium further in SIADH", true],
            ["dextrose", "Intravenous 5% dextrose", false],
          ],
          explanation:
            "In SIADH the kidneys excrete the sodium in saline and retain the water. Dextrose is free water and will lower sodium.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "na_ods",
      "What complication results from correcting chronic hyponatraemia too quickly?",
      "single",
      [
        ["ods", "Osmotic demyelination syndrome", true],
        ["cerebral_oedema", "Cerebral oedema", false],
        ["hyperkalaemia", "Hyperkalaemia", false],
      ],
      "Osmotic demyelination causes dysarthria, dysphagia, quadriparesis and 'locked-in' states, often days after over-correction.",
      { focus: "safety" },
    ),
    question(
      "na_ods_risk",
      "Which patients are at highest risk of osmotic demyelination? Select all that apply.",
      "multi",
      [
        ["alcohol", "Alcohol excess", true],
        ["malnutrition", "Malnutrition", true],
        ["hypok", "Hypokalaemia", true],
        ["liver", "Advanced liver disease", true],
        ["young", "Young age", false],
      ],
      "In high-risk patients, limit the rise to 8 mmol/L in 24 hours.",
      { focus: "safety" },
    ),
    question(
      "na_causes",
      "Which are recognised causes of SIADH? Select all that apply.",
      "multi",
      [
        ["pneumonia", "Pneumonia", true],
        ["ssri", "SSRI antidepressants", true],
        ["carbamazepine", "Carbamazepine", true],
        ["cns", "Meningitis or intracranial haemorrhage", true],
        ["furosemide", "Furosemide", false],
      ],
      "Lung disease, CNS disease, drugs and malignancy cause SIADH. Diuretics cause hyponatraemia through salt loss, not SIADH.",
      { focus: "differentials" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Sodium 118 mmol/L; serum osmolality 248",
      "Urine osmolality 520; urine sodium 58",
      "Euvolaemic; normal TSH and cortisol; no diuretics",
      "Right hilar mass in a heavy smoker",
    ],
    diagnosis: "SIADH, most likely due to small-cell lung carcinoma",
    safetyPriorities: [
      "Correct by no more than 10 mmol/L in 24 hours",
      "Avoid 0.9% saline and dextrose in SIADH",
    ],
  },
};

export const OBSTRUCTIVE_JAUNDICE_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_009",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Liver Function Tests: Painless Jaundice",
  setting: "Surgical outpatient clinic",
  scenario: {
    specialty: "Surgery",
    system: "Hepatobiliary",
    difficulty: "intermediate",
    summary:
      "A 67-year-old man has painless jaundice, pale stools and weight loss. Interpret his liver tests, clotting and ultrasound report, and plan safe investigation.",
    objectives: [
      "Distinguish cholestatic from hepatocellular liver test patterns",
      "Recognise features of malignant biliary obstruction",
      "Correct coagulopathy before procedures",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Moses Kiplagat, aged 67, has three weeks of yellow eyes, dark urine, pale stools and itching, with 6 kg of weight loss. He was diagnosed with diabetes four months ago. A non-tender mass is felt under the right ribs. His results and ultrasound report are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the liver tests and plan investigation.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here are his liver tests and the ultrasound report. What's going on?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Liver function tests",
  materials: [
    {
      id: "lft",
      kind: "lab_table",
      title: "Liver function and clotting",
      rows: [
        lab("Bilirubin", "186", "µmol/L", "3–21", "high"),
        lab("Alkaline phosphatase (ALP)", "640", "U/L", "30–130", "high"),
        lab("Gamma-GT", "820", "U/L", "< 55", "high"),
        lab("ALT", "98", "U/L", "< 45", "high"),
        lab("AST", "76", "U/L", "< 40", "high"),
        lab("Albumin", "33", "g/L", "35–50", "low"),
        lab("INR", "1.4", "", "0.8–1.2", "high"),
        lab("Haemoglobin", "12.4", "g/dL", "13.0–17.0", "low"),
        lab("White cell count", "7.8", "× 10⁹/L", "4.0–11.0"),
        lab("CRP", "9", "mg/L", "< 5", "high"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "ultrasound",
      kind: "text",
      title: "Abdominal ultrasound report",
      paragraphs: [
        "Dilated intrahepatic and extrahepatic bile ducts; common bile duct 13 mm.",
        "Distended, thin-walled gallbladder with no stones.",
        "The pancreatic head is obscured by bowel gas. No ascites. Liver texture normal; no focal lesions seen.",
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Which enzymes rise most — and how is the liver's synthetic function?",
      "Compare ALT/AST with ALP/GGT to define the pattern, and check albumin and INR for synthetic function.",
    ),
    DATA_SECTIONS.abnormalities(
      "Bilirubin, ALP and GGT versus ALT.",
      "High bilirubin with ALP and GGT raised far more than ALT: a cholestatic pattern; INR raised, albumin low.",
    ),
    DATA_SECTIONS.interpretation(
      "Dilated ducts, no stones, a palpable gallbladder.",
      "Extrahepatic biliary obstruction; with weight loss, new diabetes and a painless palpable gallbladder, pancreatic head cancer is most likely.",
    ),
    DATA_SECTIONS.significance(
      "Why is the INR raised?",
      "Obstruction prevents fat-soluble vitamin K absorption, causing a correctable coagulopathy that matters before ERCP or biopsy.",
    ),
    DATA_SECTIONS.next(
      "Stage it, and make procedures safe.",
      "Pancreatic-protocol CT for staging, CA 19-9, IV vitamin K, MDT review, and watch for cholangitis.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "lft_approach",
        "systematic",
        "review",
        "Classifies the pattern (hepatocellular vs cholestatic) and checks synthetic function",
        1,
        "Compares transaminases with ALP/GGT and reviews albumin and INR.",
        {
          prompt: "How should you approach liver tests?",
          type: "single",
          options: [
            [
              "pattern",
              "Compare ALT/AST with ALP/GGT to define the pattern, then check albumin and INR",
              true,
            ],
            ["bilirubin_only", "Look only at the bilirubin", false],
            ["alt_only", "Use ALT alone to judge liver function", false],
          ],
          explanation:
            "ALT and AST reflect hepatocyte injury; ALP and GGT reflect cholestasis; albumin and INR reflect synthetic function.",
        },
      ),
      rubricItem(
        "lft_abnormal",
        "abnormalities",
        "abnormalities",
        "Identifies a raised bilirubin with ALP and GGT raised out of proportion to ALT, plus raised INR",
        3,
        "Bilirubin 186; ALP ~5 × ULN and GGT ~15 × ULN vs ALT ~2 × ULN; INR 1.4; albumin 33.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["bili", "Marked hyperbilirubinaemia", true],
            ["cholestatic", "ALP and GGT raised much more than ALT", true],
            ["inr", "A raised INR", true],
            ["hepatitic", "Transaminases in the thousands", false],
          ],
          explanation:
            "This is a cholestatic pattern. Transaminases in the thousands would suggest viral, ischaemic or drug-induced hepatitis.",
        },
      ),
      rubricItem(
        "lft_obstruction",
        "diagnosis",
        "interpretation",
        "Concludes extrahepatic (post-hepatic) biliary obstruction",
        2,
        "Cholestatic LFTs with dilated intra- and extrahepatic ducts: extrahepatic obstruction.",
        {
          prompt: "Where is the problem?",
          type: "single",
          options: [
            ["extrahepatic", "Extrahepatic biliary obstruction", true],
            ["prehepatic", "Pre-hepatic jaundice from haemolysis", false],
            ["hepatitis", "Hepatocellular jaundice", false],
          ],
          explanation:
            "Dilated ducts confirm an obstruction below the liver. Haemolysis gives an unconjugated hyperbilirubinaemia with normal ALP and normal stools.",
        },
      ),
      rubricItem(
        "lft_cause",
        "diagnosis",
        "interpretation",
        "Identifies pancreatic head cancer as the most likely cause",
        3,
        "Painless jaundice, weight loss, new-onset diabetes, palpable non-tender gallbladder (Courvoisier), no stones.",
        {
          prompt: "What is the most likely cause?",
          type: "single",
          options: [
            ["pancreatic", "Carcinoma of the head of the pancreas", true],
            ["cbd_stone", "Common bile duct stone", false],
            ["hepatitis_a", "Hepatitis A", false],
            ["gilbert", "Gilbert syndrome", false],
          ],
          explanation:
            "Courvoisier's law: a palpable, non-tender gallbladder with painless jaundice is unlikely to be due to stones, because stone disease usually leaves a scarred, shrunken gallbladder.",
        },
      ),
      rubricItem(
        "lft_inr",
        "significance",
        "significance",
        "Explains the raised INR as vitamin K malabsorption that must be corrected before procedures",
        2,
        "Biliary obstruction → fat malabsorption → vitamin K deficiency; correct with IV vitamin K before ERCP or biopsy.",
        {
          prompt: "Why is the INR raised, and what follows?",
          type: "single",
          options: [
            [
              "vitk",
              "Vitamin K malabsorption from obstruction; give IV vitamin K and recheck before any procedure",
              true,
            ],
            [
              "ignore",
              "It is mild, so proceed to biopsy without addressing it",
              false,
              "An uncorrected coagulopathy increases bleeding risk at ERCP or biopsy.",
            ],
            ["cirrhosis", "It proves cirrhosis", false],
          ],
          explanation:
            "Bile salts are needed to absorb fat-soluble vitamins. The INR usually corrects with parenteral vitamin K.",
        },
        true,
      ),
      rubricItem(
        "lft_next",
        "next_steps",
        "next",
        "Requests pancreatic-protocol CT for staging, a tumour marker and MDT review",
        3,
        "Contrast CT (pancreatic protocol) to stage; CA 19-9 (supportive only); MDT; biliary drainage (ERCP stent) if indicated.",
        {
          prompt: "Which next steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["ct", "Contrast-enhanced pancreatic-protocol CT for diagnosis and staging", true],
            ["ca199", "CA 19-9 as a supporting test", true],
            ["mdt", "Discussion at the hepatobiliary MDT", true],
            ["hida", "A HIDA scan", false],
          ],
          explanation:
            "CT staging decides resectability before any stent is placed. CA 19-9 can also rise in benign obstruction.",
        },
      ),
      rubricItem(
        "lft_cholangitis",
        "next_steps",
        "next",
        "Safety-nets for ascending cholangitis",
        1,
        "Fever, rigors or right upper quadrant pain need urgent antibiotics and biliary drainage.",
        {
          prompt: "Which complication must you watch for while he awaits treatment?",
          type: "single",
          options: [
            [
              "cholangitis",
              "Ascending cholangitis: fever, rigors and pain need urgent review",
              true,
            ],
            ["pancreatitis_only", "Only acute pancreatitis", false],
            ["none", "None; obstruction is harmless until treated", false],
          ],
          explanation: "Stagnant bile becomes infected; cholangitis can rapidly cause sepsis.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "lft_courvoisier",
      "What does Courvoisier's law state?",
      "single",
      [
        [
          "law",
          "In painless jaundice, a palpable gallbladder is unlikely to be due to gallstones",
          true,
        ],
        ["stones", "A palpable gallbladder always means gallstones", false],
        ["murphy", "Pain on inspiration when the gallbladder is palpated", false],
      ],
      "The third option describes Murphy's sign, which suggests acute cholecystitis.",
      { focus: "differentials" },
    ),
    question(
      "lft_charcot",
      "Which features make up Charcot's triad of ascending cholangitis? Select all that apply.",
      "multi",
      [
        ["fever", "Fever or rigors", true],
        ["ruq", "Right upper quadrant pain", true],
        ["jaundice", "Jaundice", true],
        ["brady", "Bradycardia", false],
      ],
      "Adding confusion and hypotension gives Reynolds' pentad, which indicates severe sepsis.",
      { focus: "safety" },
    ),
    question(
      "lft_itch",
      "Why does obstructive jaundice cause dark urine and pale stools?",
      "single",
      [
        [
          "conjugated",
          "Conjugated bilirubin cannot reach the gut, so it is excreted in the urine instead",
          true,
        ],
        ["unconjugated", "Unconjugated bilirubin is water-soluble", false],
        ["haemolysis", "Excess red cell breakdown", false],
      ],
      "Water-soluble conjugated bilirubin spills into the urine; without bilirubin in the gut, stools lose their colour.",
      { focus: "reasoning" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Bilirubin 186 µmol/L",
      "ALP 640 and GGT 820 with ALT 98 (cholestatic pattern)",
      "INR 1.4; albumin 33",
      "Dilated intra- and extrahepatic ducts, CBD 13 mm, no stones",
    ],
    diagnosis:
      "Extrahepatic biliary obstruction, most likely carcinoma of the head of the pancreas",
    safetyPriorities: [
      "Correct the INR with IV vitamin K before procedures",
      "Watch for ascending cholangitis",
    ],
  },
};
