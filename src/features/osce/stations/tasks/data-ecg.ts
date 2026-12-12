import type { OsceTaskStation } from "../../task-schema.js";
import { question } from "../authoring.js";
import { DATA_CRITERIA, DATA_SECTIONS, DR_AMBROSE_ACTOR, lab, rubricItem } from "./authoring.js";

const ECG_APPROACH = rubricItem(
  "ecg_approach",
  "systematic",
  "review",
  "Checks patient details and calibration, then rate, rhythm, axis, intervals and morphology",
  1,
  "Mentions confirming patient/date/calibration and a structured read (rate, rhythm, axis, intervals, ST/T waves); comparison with a previous ECG earns credit.",
  {
    prompt: "How should you begin reading this ECG?",
    type: "single",
    options: [
      [
        "systematic",
        "Confirm the patient, date and calibration, then assess rate, rhythm, axis, intervals and morphology",
        true,
      ],
      ["st_only", "Look only at the ST segments", false],
      ["computer", "Rely on the machine's automated report", false],
    ],
    explanation:
      "A structured read avoids missing a second abnormality, and automated reports are frequently wrong.",
  },
);

export const INFERIOR_STEMI_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_004",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "ECG: Crushing Chest Pain",
  setting: "Emergency department, Kisii",
  scenario: {
    specialty: "Emergency medicine",
    system: "Cardiovascular",
    difficulty: "intermediate",
    summary:
      "A 61-year-old man has 90 minutes of crushing central chest pain. Interpret his ECG, localise the infarct and plan reperfusion where primary PCI is hours away.",
    objectives: [
      "Recognise ST-elevation myocardial infarction and localise the territory",
      "Identify the risk of right ventricular involvement",
      "Choose a reperfusion strategy based on time to PCI",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Patrick Ochieng, aged 61, has had crushing central chest pain with sweating and nausea for 90 minutes. He has type 2 diabetes and smokes. The nearest primary PCI centre is a six-hour transfer away. His ECG and observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the ECG and recommend immediate management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "His ECG and observations are on the desk. Talk me through them.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Chest pain ECG",
  materials: [
    {
      id: "ecg",
      kind: "ecg",
      title: "12-lead ECG, on arrival",
      ecg: { preset: "inferior_stemi", heartRate: 64 },
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "64/min, regular", flag: "normal" },
        { label: "Blood pressure", value: "104/68 mmHg", flag: "abnormal" },
        { label: "Respiratory rate", value: "20/min", flag: "normal" },
        { label: "SpO₂", value: "95% on air", flag: "normal" },
        { label: "Temperature", value: "36.8 °C", flag: "normal" },
      ],
    },
    {
      id: "summary",
      kind: "text",
      title: "Clinical summary",
      paragraphs: [
        "Man, 61. Central crushing chest pain radiating to the jaw for 90 minutes, with sweating and nausea.",
        "Type 2 diabetes on metformin; smokes 15 cigarettes a day. No previous stroke, bleeding or recent surgery.",
        "High-sensitivity troponin has been sent; the result will take 60 minutes. The nearest primary PCI centre is a six-hour transfer away.",
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Patient, date and calibration, then rate and rhythm.",
      "Confirm details and calibration, then work through rate, rhythm, axis, intervals and morphology.",
    ),
    DATA_SECTIONS.abnormalities(
      "Which leads show ST elevation, and where is there ST depression?",
      "ST elevation in II, III and aVF, greatest in III, with reciprocal ST depression in I and aVL.",
    ),
    DATA_SECTIONS.interpretation(
      "Name the infarct and the likely artery.",
      "Acute inferior STEMI; ST elevation greater in III than II, with depression in I, suggests the right coronary artery.",
    ),
    DATA_SECTIONS.significance(
      "Look at the blood pressure.",
      "Inferior STEMI with borderline hypotension raises the possibility of right ventricular infarction, which is preload-dependent.",
    ),
    DATA_SECTIONS.next(
      "Antiplatelets, then reperfusion — how far is PCI?",
      "Aspirin and a second antiplatelet per protocol; fibrinolysis without delay if primary PCI cannot be delivered within 120 minutes; record right-sided leads.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      ECG_APPROACH,
      rubricItem(
        "stemi_st_changes",
        "abnormalities",
        "abnormalities",
        "Identifies ST elevation in II, III and aVF with reciprocal depression in I and aVL",
        3,
        "Names the inferior leads with ST elevation (II, III, aVF) and the reciprocal ST depression in I/aVL.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["inferior_ste", "ST elevation in II, III and aVF", true],
            ["reciprocal", "Reciprocal ST depression in I and aVL", true],
            ["anterior_ste", "ST elevation in V1–V4", false],
            ["lbbb", "Left bundle branch block", false],
          ],
          explanation:
            "ST elevation is in the inferior leads, most marked in III, with reciprocal depression in the high lateral leads. The QRS is narrow.",
        },
      ),
      rubricItem(
        "stemi_rhythm",
        "abnormalities",
        "abnormalities",
        "Identifies sinus rhythm at about 64 per minute with normal intervals",
        1,
        "Sinus rhythm, rate about 60–65, normal PR and QRS.",
        {
          prompt: "What are the rate and rhythm?",
          type: "single",
          options: [
            ["sinus", "Sinus rhythm at about 64 per minute, normal PR and QRS", true],
            ["chb", "Complete heart block", false],
            ["af", "Atrial fibrillation", false],
          ],
          explanation:
            "There is a P wave before every QRS with a constant PR interval. Inferior infarcts can cause bradycardia and heart block, so keep monitoring.",
        },
      ),
      rubricItem(
        "stemi_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses acute inferior ST-elevation myocardial infarction",
        3,
        "States acute inferior STEMI.",
        {
          prompt: "What is the diagnosis?",
          type: "single",
          options: [
            ["inferior_stemi", "Acute inferior ST-elevation myocardial infarction", true],
            ["pericarditis", "Acute pericarditis", false],
            ["nstemi", "Non-ST-elevation myocardial infarction", false],
            ["early_repol", "Benign early repolarisation", false],
          ],
          explanation:
            "Regional ST elevation with reciprocal depression and typical pain is STEMI. Pericarditis gives widespread concave ST elevation without reciprocal change (except in aVR and V1).",
        },
      ),
      rubricItem(
        "stemi_territory",
        "diagnosis",
        "interpretation",
        "Localises the likely culprit to the right coronary artery",
        1,
        "Right coronary artery (ST elevation III > II with reciprocal change in I).",
        {
          prompt: "Which artery is most likely occluded?",
          type: "single",
          options: [
            ["rca", "Right coronary artery", true],
            ["lad", "Left anterior descending artery", false],
            ["lmca", "Left main stem", false],
          ],
          explanation:
            "Inferior STEMI is usually due to right coronary occlusion; ST elevation greater in III than II with depression in I supports this over the circumflex.",
        },
      ),
      rubricItem(
        "stemi_rv",
        "significance",
        "significance",
        "Recognises possible right ventricular involvement and the danger of nitrates",
        2,
        "Notes BP 104/68 and possible RV infarction; nitrates (and diuretics) may cause profound hypotension; right-sided leads needed.",
        {
          prompt: "What does his blood pressure mean for treatment?",
          type: "single",
          options: [
            [
              "rv_caution",
              "Right ventricular infarction is possible, so avoid nitrates until it is excluded and support preload",
              true,
            ],
            [
              "nitrate",
              "Give sublingual nitrate repeatedly for the pain",
              false,
              "Nitrates can cause profound hypotension in right ventricular infarction.",
            ],
            ["irrelevant", "Blood pressure does not affect treatment", false],
          ],
          explanation:
            "The right ventricle is preload-dependent when infarcted. Nitrates and diuretics can precipitate collapse; cautious fluids support output.",
        },
        true,
      ),
      rubricItem(
        "stemi_time_critical",
        "significance",
        "significance",
        "Recognises a time-critical emergency in which reperfusion must not wait for troponin",
        2,
        "Reperfusion decision is made on the ECG and history; troponin must not delay it.",
        {
          prompt: "How should the pending troponin affect your decision?",
          type: "single",
          options: [
            [
              "no_wait",
              "It should not delay reperfusion; the ECG and history are diagnostic",
              true,
            ],
            [
              "wait",
              "Wait for the troponin before deciding on reperfusion",
              false,
              "Waiting for troponin in STEMI delays reperfusion and loses heart muscle.",
            ],
          ],
          explanation: "Time is muscle: STEMI is diagnosed on the ECG and clinical picture.",
        },
        true,
      ),
      rubricItem(
        "stemi_immediate",
        "next_steps",
        "next",
        "Gives immediate treatment: aspirin, a second antiplatelet per protocol, analgesia, oxygen only if hypoxic, and right-sided leads",
        2,
        "Aspirin 300 mg, P2Y12 inhibitor per protocol, opioid analgesia with antiemetic, oxygen only if SpO₂ < 90%, V4R recording, continuous monitoring.",
        {
          prompt: "Which immediate actions are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["aspirin", "Aspirin 300 mg now, and a second antiplatelet per local protocol", true],
            ["v4r", "Record right-sided leads (V4R)", true],
            ["monitor", "Continuous cardiac monitoring with a defibrillator nearby", true],
            ["high_flow", "High-flow oxygen for every patient regardless of saturation", false],
          ],
          explanation:
            "Routine oxygen in non-hypoxic patients gives no benefit. Monitoring matters because inferior infarcts can cause heart block and arrhythmias.",
        },
      ),
      rubricItem(
        "stemi_reperfusion",
        "next_steps",
        "next",
        "Chooses fibrinolysis because primary PCI cannot be delivered within 120 minutes",
        3,
        "Gives fibrinolysis (after checking contraindications) since PCI is > 120 min away and symptoms < 12 h; then transfer for angiography.",
        {
          prompt: "Which reperfusion strategy is best here?",
          type: "single",
          options: [
            [
              "lysis",
              "Fibrinolysis now, after checking contraindications, then transfer to a PCI centre",
              true,
            ],
            ["transfer_only", "Transfer for primary PCI without fibrinolysis", false],
            ["conservative", "No reperfusion; treat medically", false],
          ],
          explanation:
            "If primary PCI cannot be performed within 120 minutes of diagnosis and symptoms began less than 12 hours ago, fibrinolysis should be given without delay, followed by transfer for angiography.",
        },
        true,
      ),
    ],
  },
  examinerQuestions: [
    question(
      "stemi_lysis_ci",
      "Which are absolute contraindications to fibrinolysis? Select all that apply.",
      "multi",
      [
        ["ich", "Any previous intracranial haemorrhage", true],
        ["stroke", "Ischaemic stroke in the past six months", true],
        ["bleeding", "Active internal bleeding", true],
        ["diabetes", "Diabetes", false],
        ["age", "Age over 60", false],
      ],
      "Previous intracranial haemorrhage, recent ischaemic stroke, active bleeding, recent major trauma or surgery, and suspected aortic dissection are absolute contraindications.",
      { focus: "safety" },
    ),
    question(
      "stemi_v4r",
      "What would ST elevation in V4R show?",
      "single",
      [
        ["rv", "Right ventricular infarction", true],
        ["posterior", "Posterior infarction", false],
        ["pericarditis", "Pericarditis", false],
      ],
      "ST elevation of 1 mm or more in V4R indicates right ventricular involvement; posterior infarction is shown by ST depression in V1–V3 and ST elevation in V7–V9.",
      { focus: "interpretation" },
    ),
    question(
      "stemi_success",
      "How would you judge whether fibrinolysis has worked at 60–90 minutes?",
      "single",
      [
        [
          "st_resolution",
          "Resolution of ST elevation by more than half, with relief of pain",
          true,
        ],
        ["troponin", "A falling troponin within the hour", false],
        ["bp", "A rise in blood pressure", false],
      ],
      "Failure of ST resolution by at least 50% at 60–90 minutes suggests failed reperfusion and needs rescue PCI.",
      { focus: "management" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "ST elevation in II, III and aVF (greatest in III)",
      "Reciprocal ST depression in I and aVL",
      "Sinus rhythm about 64/min",
      "BP 104/68 mmHg",
    ],
    diagnosis:
      "Acute inferior STEMI (probable right coronary artery occlusion) with possible right ventricular involvement",
    safetyPriorities: [
      "Do not delay reperfusion for troponin",
      "Avoid nitrates until right ventricular infarction is excluded",
      "Fibrinolysis when primary PCI is more than 120 minutes away",
    ],
  },
};

export const AF_RAPID_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_005",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "ECG: Palpitations in an Older Woman",
  setting: "Medical admissions unit",
  scenario: {
    specialty: "Medicine",
    system: "Cardiovascular",
    difficulty: "intermediate",
    summary:
      "A 72-year-old woman has four days of palpitations and breathlessness. Interpret her ECG and bloods, assess stroke risk and plan rate control and anticoagulation.",
    objectives: [
      "Recognise atrial fibrillation with a rapid ventricular response",
      "Decide between rate control and emergency cardioversion based on stability",
      "Calculate CHA₂DS₂-VASc and plan anticoagulation",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mrs Josephine Wangari, aged 72, has had palpitations and breathlessness on exertion for four days. She has hypertension and type 2 diabetes. Her ECG, observations and blood results are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the ECG and results and plan management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Her ECG and results are on the desk. What do you see?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Palpitations ECG",
  materials: [
    {
      id: "ecg",
      kind: "ecg",
      title: "12-lead ECG",
      ecg: { preset: "af_rapid", heartRate: 138 },
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "138/min, irregularly irregular", flag: "abnormal" },
        { label: "Blood pressure", value: "128/78 mmHg", flag: "normal" },
        { label: "Respiratory rate", value: "22/min", flag: "abnormal" },
        { label: "SpO₂", value: "95% on air", flag: "normal" },
        { label: "Temperature", value: "36.9 °C", flag: "normal" },
      ],
    },
    {
      id: "bloods",
      kind: "lab_table",
      title: "Blood results",
      rows: [
        lab("Haemoglobin", "13.2", "g/dL", "12.0–16.0"),
        lab("Sodium", "139", "mmol/L", "135–145"),
        lab("Potassium", "4.1", "mmol/L", "3.5–5.0"),
        lab("Magnesium", "0.82", "mmol/L", "0.70–1.00"),
        lab("Creatinine", "88", "µmol/L", "45–90"),
        lab("eGFR", "58", "mL/min/1.73 m²", "> 60", "low"),
        lab("TSH", "1.6", "mU/L", "0.4–4.0"),
        lab("High-sensitivity troponin", "9", "ng/L", "< 16"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Clinical summary",
      paragraphs: [
        "Woman, 72. Palpitations and breathlessness on exertion for four days. No chest pain, fainting or ankle swelling.",
        "Hypertension and type 2 diabetes. No previous stroke, TIA, heart failure, bleeding or falls. Takes amlodipine and metformin. Drinks no alcohol.",
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Rate and rhythm first: is it regular?",
      "Confirm details, then rate and rhythm; an irregularly irregular rhythm without P waves is atrial fibrillation.",
    ),
    DATA_SECTIONS.abnormalities(
      "Look for P waves and at the baseline.",
      "No P waves, a fibrillatory baseline, narrow QRS complexes and an irregular ventricular rate of about 138.",
    ),
    DATA_SECTIONS.interpretation(
      "Name the rhythm and comment on the bloods.",
      "Atrial fibrillation with a rapid ventricular response; normal TSH, potassium and magnesium; troponin not raised.",
    ),
    DATA_SECTIONS.significance(
      "Is she stable, and how long has it lasted?",
      "She is haemodynamically stable; onset more than 48 hours ago means cardioversion risks stroke without anticoagulation. CHA₂DS₂-VASc is 4.",
    ),
    DATA_SECTIONS.next(
      "Rate, anticoagulation, cause.",
      "Rate control with a beta-blocker, anticoagulation after bleeding-risk review, an echocardiogram, and follow-up.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      ECG_APPROACH,
      rubricItem(
        "af_features",
        "abnormalities",
        "abnormalities",
        "Identifies an irregularly irregular narrow-complex tachycardia without P waves",
        3,
        "Irregularly irregular rhythm, rate about 130–140, absent P waves, fibrillatory baseline, narrow QRS.",
        {
          prompt: "Which features are present? Select all that apply.",
          type: "multi",
          options: [
            ["irregular", "Irregularly irregular ventricular rhythm", true],
            ["no_p", "No discernible P waves, with a fibrillatory baseline", true],
            ["narrow", "Narrow QRS complexes at about 138 per minute", true],
            ["sawtooth", "Regular saw-tooth flutter waves at 300 per minute", false],
            ["ste", "ST elevation", false],
          ],
          explanation:
            "Atrial fibrillation has no organised atrial activity and an irregular ventricular response. Flutter waves are regular and usually give a regular ventricular rate.",
        },
      ),
      rubricItem(
        "af_bloods",
        "abnormalities",
        "abnormalities",
        "Notes normal TSH, electrolytes and troponin, and mildly reduced eGFR",
        1,
        "TSH, K⁺, Mg²⁺ normal; troponin not raised; eGFR 58.",
        {
          prompt: "What do the blood results show?",
          type: "single",
          options: [
            ["normal", "Normal TSH, potassium, magnesium and troponin; mildly reduced eGFR", true],
            ["thyrotox", "Thyrotoxicosis", false],
            ["mi", "A raised troponin indicating infarction", false],
          ],
          explanation:
            "Thyrotoxicosis and electrolyte disturbance are common reversible triggers and have been excluded. Renal function matters for anticoagulant dosing.",
        },
      ),
      rubricItem(
        "af_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses atrial fibrillation with a rapid ventricular response",
        3,
        "States AF with rapid ventricular response (fast AF).",
        {
          prompt: "What is the rhythm?",
          type: "single",
          options: [
            ["af_rvr", "Atrial fibrillation with a rapid ventricular response", true],
            ["svt", "Supraventricular (re-entrant) tachycardia", false],
            ["sinus_tachy", "Sinus tachycardia", false],
            ["vt", "Ventricular tachycardia", false],
          ],
          explanation: "SVT and sinus tachycardia are regular; VT has broad complexes.",
        },
      ),
      rubricItem(
        "af_stability",
        "significance",
        "significance",
        "Recognises a stable patient with AF for more than 48 hours, so no immediate cardioversion",
        2,
        "No shock, syncope, ischaemia or severe heart failure; onset > 48 h so cardioversion would risk stroke without anticoagulation.",
        {
          prompt: "Should she have immediate cardioversion?",
          type: "single",
          options: [
            [
              "no",
              "No: she is stable and AF has lasted more than 48 hours, so cardioversion now risks embolic stroke",
              true,
            ],
            [
              "yes_amio",
              "Yes: chemical cardioversion with amiodarone now",
              false,
              "Cardioverting AF of more than 48 hours without anticoagulation or imaging risks embolic stroke.",
            ],
          ],
          explanation:
            "Emergency electrical cardioversion is for haemodynamic instability. Otherwise, AF lasting more than 48 hours needs at least three weeks of anticoagulation (or TOE) before elective cardioversion.",
        },
        true,
      ),
      rubricItem(
        "af_chads",
        "significance",
        "significance",
        "Calculates a CHA₂DS₂-VASc score of 4",
        2,
        "Age 65–74 (1), female (1), hypertension (1), diabetes (1) = 4.",
        {
          prompt: "What is her CHA₂DS₂-VASc score?",
          type: "single",
          options: [
            ["four", "4: age 65–74, female sex, hypertension and diabetes", true],
            ["two", "2", false],
            ["six", "6", false],
          ],
          explanation:
            "A score of 2 or more in a woman means anticoagulation is recommended, unless contraindicated.",
        },
      ),
      rubricItem(
        "af_rate",
        "next_steps",
        "next",
        "Recommends rate control with a beta-blocker (or a rate-limiting calcium-channel blocker)",
        2,
        "Beta-blocker such as bisoprolol or metoprolol; diltiazem/verapamil if no heart failure; digoxin if sedentary or with heart failure.",
        {
          prompt: "What is the best first step for her heart rate?",
          type: "single",
          options: [
            ["bb", "Rate control with a beta-blocker such as bisoprolol", true],
            ["adenosine", "Adenosine to terminate the rhythm", false],
            ["dc", "Emergency DC cardioversion", false],
          ],
          explanation:
            "Adenosine does not terminate AF. A beta-blocker or rate-limiting calcium-channel blocker is first-line for stable fast AF.",
        },
      ),
      rubricItem(
        "af_anticoag",
        "next_steps",
        "next",
        "Recommends anticoagulation after assessing bleeding risk",
        3,
        "DOAC (e.g. apixaban) or warfarin after bleeding-risk review (HAS-BLED) and renal function; aspirin is not an alternative.",
        {
          prompt: "How should her stroke risk be managed?",
          type: "single",
          options: [
            [
              "anticoag",
              "Offer an anticoagulant (a DOAC such as apixaban, or warfarin) after assessing bleeding risk",
              true,
            ],
            [
              "aspirin",
              "Aspirin instead of an anticoagulant",
              false,
              "Aspirin does not adequately prevent stroke in AF and still causes bleeding.",
            ],
            ["nothing", "No treatment needed", false],
          ],
          explanation:
            "Anticoagulation reduces AF-related stroke by about two-thirds. Aspirin is not recommended for stroke prevention in AF.",
        },
        true,
      ),
      rubricItem(
        "af_workup",
        "next_steps",
        "next",
        "Plans an echocardiogram and review of the cause",
        1,
        "Echocardiogram for structural disease and LV function; review blood pressure and other triggers.",
        {
          prompt: "Which further test is most useful now?",
          type: "single",
          options: [
            ["echo", "Transthoracic echocardiogram", true],
            ["ct_head", "CT head", false],
            ["eeg", "EEG", false],
          ],
          explanation:
            "Echocardiography identifies valve disease, left atrial size and ventricular function, which guide drug choice and long-term management.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "af_dccv",
      "Which features would make you choose emergency electrical cardioversion? Select all that apply.",
      "multi",
      [
        ["shock", "Shock or hypotension", true],
        ["syncope", "Syncope", true],
        ["ischaemia", "Myocardial ischaemia", true],
        ["hf", "Severe heart failure", true],
        ["rate", "A heart rate above 120 on its own", false],
      ],
      "Adverse features (shock, syncope, ischaemia, heart failure) mandate synchronised DC cardioversion; a fast rate alone does not.",
      { focus: "safety" },
    ),
    question(
      "af_ccb_hf",
      "Why would diltiazem or verapamil be avoided if she had heart failure with reduced ejection fraction?",
      "single",
      [
        ["inotrope", "They are negatively inotropic and can worsen heart failure", true],
        ["bleeding", "They increase bleeding risk", false],
        ["renal", "They are renally cleared", false],
      ],
      "Rate-limiting calcium-channel blockers reduce contractility; beta-blockers or digoxin are preferred in HFrEF.",
      { focus: "management" },
    ),
    question(
      "af_hasbled",
      "How should a bleeding-risk score such as HAS-BLED be used?",
      "single",
      [
        [
          "modify",
          "To identify and correct modifiable bleeding risks, not as a reason on its own to withhold anticoagulation",
          true,
        ],
        ["withhold", "To withhold anticoagulation whenever the score is 2 or more", false],
        ["dose", "To choose the anticoagulant dose", false],
      ],
      "A high bleeding score prompts closer review and correction of risks such as uncontrolled blood pressure, alcohol or NSAIDs.",
      { focus: "reasoning" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Irregularly irregular narrow-complex rhythm at about 138/min",
      "No P waves; fibrillatory baseline",
      "Haemodynamically stable; onset four days ago",
      "Normal TSH, potassium, magnesium and troponin",
    ],
    diagnosis: "Atrial fibrillation with a rapid ventricular response; CHA₂DS₂-VASc 4",
    safetyPriorities: [
      "Do not cardiovert AF of more than 48 hours without anticoagulation or imaging",
      "Anticoagulate rather than give aspirin",
      "Emergency DC cardioversion only for adverse features",
    ],
  },
};

export const HYPERKALAEMIA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_006",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Missed Dialysis: Electrolytes and ECG",
  setting: "Emergency department",
  scenario: {
    specialty: "Medicine",
    system: "Renal",
    difficulty: "advanced",
    summary:
      "A 49-year-old man on haemodialysis has missed two sessions and feels weak. Interpret his blood results and ECG and treat a life-threatening electrolyte emergency.",
    objectives: [
      "Recognise severe hyperkalaemia and its ECG changes",
      "Prioritise myocardial protection, potassium shift and removal",
      "Anticipate the hazards of treatment",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Kennedy Wekesa, aged 49, has end-stage kidney disease and is on haemodialysis three times a week. He missed his last two sessions because he could not afford transport. He feels weak and has palpitations. His blood results, ECG and observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the results and ECG and outline emergency management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "The lab has phoned these results through. Talk me through them.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Electrolyte emergency",
  materials: [
    {
      id: "chemistry",
      kind: "lab_table",
      title: "Urea and electrolytes",
      caption: "Repeat sample, not haemolysed",
      rows: [
        lab("Sodium", "136", "mmol/L", "135–145"),
        lab("Potassium", "7.4", "mmol/L", "3.5–5.0", "critical"),
        lab("Urea", "38.6", "mmol/L", "2.5–7.8", "high"),
        lab("Creatinine", "1120", "µmol/L", "60–110", "high"),
        lab("Bicarbonate", "14", "mmol/L", "22–29", "low"),
        lab("Glucose", "6.2", "mmol/L", "4.0–7.8"),
        lab("Adjusted calcium", "2.05", "mmol/L", "2.20–2.60", "low"),
        lab("Phosphate", "2.6", "mmol/L", "0.8–1.5", "high"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "ecg",
      kind: "ecg",
      title: "12-lead ECG",
      ecg: { preset: "hyperkalaemia", heartRate: 58 },
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "58/min, regular", flag: "abnormal" },
        { label: "Blood pressure", value: "162/96 mmHg", flag: "abnormal" },
        { label: "Respiratory rate", value: "20/min", flag: "normal" },
        { label: "SpO₂", value: "94% on air", flag: "abnormal" },
        { label: "Temperature", value: "36.7 °C", flag: "normal" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Is the sample reliable?",
      "Confirm the patient and that the sample is not haemolysed before acting on a high potassium.",
    ),
    DATA_SECTIONS.abnormalities(
      "Potassium first, then acid–base; then the ECG.",
      "Potassium 7.4 with metabolic acidosis and uraemia; ECG shows peaked T waves, flattened P waves, a long PR and a broad QRS.",
    ),
    DATA_SECTIONS.interpretation(
      "Put the bloods and ECG together.",
      "Severe hyperkalaemia with ECG changes due to missed dialysis, with metabolic acidosis.",
    ),
    DATA_SECTIONS.significance(
      "What can this rhythm turn into?",
      "Broadening QRS is a pre-arrest sign: risk of bradyarrhythmia, ventricular fibrillation or asystole at any moment.",
    ),
    DATA_SECTIONS.next(
      "Protect, shift, remove, monitor.",
      "IV calcium first, then insulin–glucose (with glucose monitoring) and salbutamol, then urgent dialysis, on a cardiac monitor.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "k_reliable",
        "systematic",
        "review",
        "Confirms the result is genuine (repeat, non-haemolysed sample) and reviews all values",
        1,
        "Mentions checking for haemolysis or a repeat sample, and reviewing the whole panel.",
        {
          prompt: "What should you check before acting on the potassium?",
          type: "single",
          options: [
            [
              "haemolysis",
              "That it is the right patient and a non-haemolysed sample — here it is a confirmed repeat",
              true,
            ],
            ["wait", "Wait for a third sample before treating", false],
            ["ignore", "Nothing; potassium results are always accurate", false],
          ],
          explanation:
            "Haemolysis falsely raises potassium, but treatment must not be delayed when the ECG is abnormal.",
        },
      ),
      rubricItem(
        "k_bloods",
        "abnormalities",
        "abnormalities",
        "Identifies potassium 7.4, low bicarbonate, and very high urea and creatinine",
        2,
        "K⁺ 7.4 (severe), HCO₃⁻ 14 (metabolic acidosis), urea 38.6 and creatinine 1120 (uraemia); low calcium and high phosphate also noted.",
        {
          prompt: "Which abnormalities are present? Select all that apply.",
          type: "multi",
          options: [
            ["k", "Severe hyperkalaemia (7.4 mmol/L)", true],
            ["acidosis", "Low bicarbonate (metabolic acidosis)", true],
            ["uraemia", "Very high urea and creatinine", true],
            ["hyponat", "Significant hyponatraemia", false],
          ],
          explanation:
            "Potassium of 6.5 or more is severe. Acidosis shifts potassium out of cells and worsens hyperkalaemia.",
        },
      ),
      rubricItem(
        "k_ecg",
        "abnormalities",
        "abnormalities",
        "Identifies peaked T waves, flattened P waves, a prolonged PR and a broad QRS",
        3,
        "Peaked T waves (V2–V4), small/flattened P waves, PR > 200 ms, QRS about 120 ms.",
        {
          prompt: "Which ECG changes are present? Select all that apply.",
          type: "multi",
          options: [
            ["peaked_t", "Tall, peaked T waves", true],
            ["flat_p", "Flattened P waves", true],
            ["long_pr", "Prolonged PR interval", true],
            ["broad_qrs", "Broadened QRS complex", true],
            ["ste", "Regional ST elevation", false],
          ],
          explanation:
            "Hyperkalaemic changes progress from peaked T waves to P-wave flattening, PR prolongation and QRS widening, then a sine-wave pattern.",
        },
      ),
      rubricItem(
        "k_diagnosis",
        "diagnosis",
        "interpretation",
        "Concludes severe hyperkalaemia with ECG changes due to missed dialysis",
        3,
        "Severe hyperkalaemia with ECG changes, caused by missed haemodialysis, with metabolic acidosis.",
        {
          prompt: "What is the overall interpretation?",
          type: "single",
          options: [
            [
              "severe_k",
              "Severe hyperkalaemia with ECG changes due to missed dialysis, with metabolic acidosis",
              true,
            ],
            ["stemi", "Anterior myocardial infarction", false],
            ["artefact", "Spurious hyperkalaemia from haemolysis", false],
          ],
          explanation:
            "A confirmed non-haemolysed result with matching ECG changes in an anuric dialysis patient is true severe hyperkalaemia.",
        },
      ),
      rubricItem(
        "k_urgency",
        "significance",
        "significance",
        "Recognises an immediately life-threatening emergency",
        2,
        "Risk of cardiac arrest (VF/asystole) at any time; needs immediate treatment and monitoring.",
        {
          prompt: "How urgent is this?",
          type: "single",
          options: [
            ["now", "Immediately life-threatening; treat now on a cardiac monitor", true],
            [
              "tomorrow",
              "Repeat the potassium tomorrow and dialyse at his next session",
              false,
              "Severe hyperkalaemia with ECG changes can cause cardiac arrest within minutes.",
            ],
          ],
          explanation: "QRS broadening is a pre-arrest finding.",
        },
        true,
      ),
      rubricItem(
        "k_calcium",
        "next_steps",
        "next",
        "Gives IV calcium first to stabilise the myocardium",
        3,
        "10% calcium gluconate IV (e.g. 30 mL over 5–10 min; or calcium chloride via a large vein), repeated if ECG changes persist.",
        {
          prompt: "What is the first drug to give?",
          type: "single",
          options: [
            ["calcium", "Intravenous calcium gluconate to stabilise the heart", true],
            [
              "kcl",
              "Intravenous potassium chloride",
              false,
              "Giving potassium in severe hyperkalaemia could be fatal.",
            ],
            ["furosemide", "Intravenous furosemide", false],
            ["binder", "An oral potassium binder alone", false],
          ],
          explanation:
            "Calcium protects the myocardium within minutes but does not lower potassium. Diuretics are ineffective in an anuric patient, and binders act too slowly.",
        },
        true,
      ),
      rubricItem(
        "k_shift_remove",
        "next_steps",
        "next",
        "Shifts potassium with insulin–glucose and salbutamol, and arranges urgent dialysis with monitoring",
        3,
        "Soluble insulin 10 units with 25 g glucose, glucose monitoring for hypoglycaemia; nebulised salbutamol; urgent haemodialysis; continuous ECG monitoring; avoid large fluid volumes.",
        {
          prompt: "Which further steps are needed? Select all that apply.",
          type: "multi",
          options: [
            ["insulin", "Insulin with glucose, and regular glucose checks", true],
            ["salbutamol", "Nebulised salbutamol as an adjunct", true],
            ["dialysis", "Urgent haemodialysis", true],
            ["monitor", "Continuous cardiac monitoring", true],
            ["fluids", "A large intravenous fluid bolus", false],
          ],
          explanation:
            "Insulin and salbutamol shift potassium into cells for a few hours; dialysis removes it. He is anuric and hypertensive, so large fluid volumes risk pulmonary oedema.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "k_calcium_mechanism",
      "Why does calcium not lower the potassium level?",
      "single",
      [
        [
          "membrane",
          "It stabilises the cardiac membrane but does not shift or remove potassium",
          true,
        ],
        ["slow", "It works too slowly to show an effect", false],
        ["binds", "It binds potassium in the gut", false],
      ],
      "Calcium raises the threshold potential, protecting against arrhythmia for 30–60 minutes while other treatments act.",
      { focus: "reasoning" },
    ),
    question(
      "k_hypo",
      "What is the main hazard of insulin–glucose treatment, and how is it prevented?",
      "single",
      [
        [
          "hypoglycaemia",
          "Hypoglycaemia; check glucose regularly for several hours afterwards",
          true,
        ],
        ["hyperglycaemia", "Hyperglycaemia; give extra insulin", false],
        ["hypercalcaemia", "Hypercalcaemia; stop calcium", false],
      ],
      "Hypoglycaemia is common, particularly in kidney failure where insulin clearance is reduced, and can occur hours later.",
      { focus: "safety" },
    ),
    question(
      "k_prevention",
      "What would help prevent this from happening again?",
      "multi",
      [
        [
          "transport",
          "Addressing the barrier to attending dialysis, such as transport costs",
          true,
        ],
        ["diet", "Dietary advice on high-potassium foods", true],
        ["drugs", "Reviewing potassium-raising medicines", true],
        ["skip", "Advising him to skip dialysis when he feels well", false],
      ],
      "Social barriers to dialysis attendance, diet and medicines such as ACE inhibitors or spironolactone all contribute.",
      { focus: "management" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Potassium 7.4 mmol/L on a non-haemolysed repeat sample",
      "Bicarbonate 14 mmol/L; urea 38.6; creatinine 1120",
      "Peaked T waves, flattened P waves, PR 216 ms, QRS about 120 ms",
    ],
    diagnosis:
      "Severe hyperkalaemia with ECG changes due to missed haemodialysis, with metabolic acidosis",
    safetyPriorities: [
      "IV calcium immediately",
      "Monitor glucose after insulin–glucose",
      "Urgent dialysis on a cardiac monitor",
    ],
  },
};
