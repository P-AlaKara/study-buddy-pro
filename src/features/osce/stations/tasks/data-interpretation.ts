import type { OsceTaskStation } from "../../task-schema.js";
import { question } from "../authoring.js";
import { DATA_CRITERIA, DR_AMBROSE_ACTOR, lab, rubricItem, section } from "./authoring.js";

const DATA_SECTIONS = {
  review: (hint: string, teachingPoint: string) =>
    section(
      "review",
      "Review findings",
      "Approach the material systematically",
      "Describe how you approach the material and the key details you check first.",
      teachingPoint,
      hint,
    ),
  abnormalities: (hint: string, teachingPoint: string) =>
    section(
      "abnormalities",
      "Abnormalities",
      "Identify the important abnormalities",
      "List the abnormal findings and what each one shows.",
      teachingPoint,
      hint,
    ),
  interpretation: (hint: string, teachingPoint: string) =>
    section(
      "interpretation",
      "Interpretation",
      "Interpret the findings together",
      "Give your overall interpretation and the most likely diagnosis.",
      teachingPoint,
      hint,
    ),
  significance: (hint: string, teachingPoint: string) =>
    section(
      "significance",
      "Significance",
      "Explain the clinical significance",
      "Explain what this means for the patient and how urgent it is.",
      teachingPoint,
      hint,
    ),
  next: (hint: string, teachingPoint: string) =>
    section(
      "next",
      "Next steps",
      "Recommend next steps",
      "State the investigations or actions you would take next, in order of priority.",
      teachingPoint,
      hint,
    ),
};

export const FBC_ANAEMIA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_001",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Full Blood Count: Anaemia",
  setting: "General outpatient clinic",
  scenario: {
    specialty: "Medicine",
    system: "Haematology",
    difficulty: "beginner",
    summary:
      "A 34-year-old woman has three months of tiredness. Interpret her full blood count and iron studies, and recommend next steps.",
    objectives: [
      "Interpret a full blood count systematically",
      "Classify anaemia using red cell indices and ferritin",
      "Identify the likely cause and appropriate next steps",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Ms Mary Achieng, aged 34, has had three months of tiredness and breathlessness on exertion. Her full blood count and ferritin are on the desk. Interpret the results and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the full blood count and ferritin.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "The investigation report is on the desk. Please interpret the results.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Full blood count interpretation",
  materials: [
    {
      id: "fbc",
      kind: "lab_table",
      title: "Investigation report",
      caption: "Venous blood, taken this morning",
      rows: [
        lab("Haemoglobin", "8.9", "g/dL", "12.0–16.0", "low"),
        lab("Mean cell volume (MCV)", "68", "fL", "80–100", "low"),
        lab("Mean cell haemoglobin (MCH)", "21", "pg", "27–33", "low"),
        lab("Red cell distribution width", "18.5", "%", "11.5–14.5", "high"),
        lab("White cell count", "6.9", "× 10⁹/L", "4.0–11.0"),
        lab("Platelets", "452", "× 10⁹/L", "150–400", "high"),
        lab("Ferritin", "6", "µg/L", "15–150", "low"),
      ],
      footnote: "Example reference ranges only; use your laboratory's ranges in practice.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Patient summary",
      paragraphs: [
        "Woman, 34, three months of tiredness and breathlessness climbing stairs.",
        "Heavy periods for a year, with clots and 'flooding'. Eats little red meat.",
        "No weight loss, change in bowel habit, black stools or indigestion. No regular medicines.",
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Start with the patient, the date and the reference ranges.",
      "Check identity, date and reference ranges before interpreting any value, then review each cell line.",
    ),
    DATA_SECTIONS.abnormalities(
      "Look at the haemoglobin, then the red cell indices.",
      "Low haemoglobin with low MCV and MCH is a microcytic, hypochromic anaemia.",
    ),
    DATA_SECTIONS.interpretation(
      "Which test distinguishes the common causes of microcytosis?",
      "A low ferritin confirms iron deficiency; a normal ferritin points towards thalassaemia trait or anaemia of chronic disease.",
    ),
    DATA_SECTIONS.significance(
      "Link the result to the history.",
      "Menorrhagia is the commonest cause of iron deficiency in premenopausal women; always consider gastrointestinal loss.",
    ),
    DATA_SECTIONS.next(
      "Treat the deficiency and the cause.",
      "Treat with oral iron, recheck the haemoglobin, and investigate the source of loss.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "fbc_approach",
        "systematic",
        "review",
        "Checks patient details and reference ranges, then reviews each cell line",
        1,
        "Mentions checking identity/date/reference ranges or reviewing Hb, white cells and platelets in turn.",
        {
          prompt: "How should you begin interpreting this report?",
          type: "single",
          options: [
            [
              "systematic",
              "Confirm the patient, date and reference ranges, then review each cell line",
              true,
            ],
            ["most_abnormal", "Go straight to the most abnormal value", false],
            ["skip_ranges", "Interpret against values memorised from textbooks", false],
          ],
          explanation:
            "A systematic approach avoids missing abnormalities and errors from the wrong patient or reference range.",
        },
      ),
      rubricItem(
        "fbc_microcytic",
        "abnormalities",
        "abnormalities",
        "Identifies anaemia with microcytic, hypochromic indices",
        3,
        "Low haemoglobin (anaemia) with low MCV (microcytic) and low MCH (hypochromic).",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["hb_low", "Low haemoglobin (anaemia)", true],
            ["mcv_low", "Low MCV (microcytosis)", true],
            ["mch_low", "Low MCH (hypochromia)", true],
            ["wcc_low", "Low white cell count", false],
            ["mcv_high", "Raised MCV (macrocytosis)", false],
          ],
          explanation:
            "Haemoglobin, MCV and MCH are all low: a microcytic, hypochromic anaemia. The white cell count is normal.",
        },
      ),
      rubricItem(
        "fbc_ferritin_platelets",
        "abnormalities",
        "abnormalities",
        "Identifies low ferritin and a mildly raised platelet count",
        2,
        "Ferritin is low; platelets are mildly raised (reactive thrombocytosis).",
        {
          prompt: "What do the ferritin and platelets show? Select all that apply.",
          type: "multi",
          options: [
            ["ferritin_low", "Ferritin is low", true],
            ["plt_high", "Platelets are mildly raised", true],
            ["plt_low", "Platelets are low", false],
            ["ferritin_normal", "Ferritin is normal", false],
          ],
          explanation:
            "A ferritin of 6 µg/L confirms depleted iron stores. Mild thrombocytosis is common in iron deficiency.",
        },
      ),
      rubricItem(
        "fbc_diagnosis",
        "diagnosis",
        "interpretation",
        "Concludes iron-deficiency anaemia",
        3,
        "States iron-deficiency anaemia (microcytic anaemia with low ferritin).",
        {
          prompt: "What is the most likely diagnosis?",
          type: "single",
          options: [
            ["ida", "Iron-deficiency anaemia", true],
            ["b12", "Vitamin B12 deficiency", false],
            ["acd", "Anaemia of chronic disease", false],
            ["thal", "Thalassaemia trait", false],
          ],
          explanation:
            "Microcytic, hypochromic anaemia with a low ferritin is iron deficiency. B12 deficiency is macrocytic; thalassaemia trait and chronic disease typically have a normal or raised ferritin.",
        },
      ),
      rubricItem(
        "fbc_cause",
        "significance",
        "significance",
        "Links the deficiency to heavy menstrual bleeding (with diet contributing)",
        2,
        "Identifies menorrhagia as the most likely cause; diet may contribute.",
        {
          prompt: "What is the most likely cause in this patient?",
          type: "single",
          options: [
            ["menorrhagia", "Heavy menstrual bleeding, with low dietary iron contributing", true],
            ["haemolysis", "Haemolysis", false],
            ["marrow", "Bone marrow failure", false],
          ],
          explanation:
            "Heavy periods are the commonest cause of iron deficiency in premenopausal women.",
        },
      ),
      rubricItem(
        "fbc_severity",
        "significance",
        "significance",
        "Recognises moderate, symptomatic anaemia that is not an emergency if she is stable",
        2,
        "Describes moderate symptomatic anaemia; transfusion is not routinely needed if stable.",
        {
          prompt: "How urgent is this anaemia?",
          type: "single",
          options: [
            [
              "moderate",
              "Moderate and symptomatic; treat promptly, transfusion only if unstable or severely symptomatic",
              true,
            ],
            ["transfuse", "Transfuse immediately regardless of symptoms", false],
            ["ignore", "Mild; no treatment needed", false],
          ],
          explanation:
            "A haemoglobin of 8.9 g/dL with exertional symptoms needs prompt treatment, but transfusion is reserved for instability or severe symptoms.",
        },
      ),
      rubricItem(
        "fbc_treat",
        "next_steps",
        "next",
        "Recommends oral iron with a follow-up haemoglobin",
        2,
        "Recommends oral iron replacement and a repeat haemoglobin (about 2–4 weeks) to confirm response.",
        {
          prompt: "How should the deficiency be treated? Select all that apply.",
          type: "multi",
          options: [
            ["oral_iron", "Start oral iron", true],
            ["recheck", "Recheck haemoglobin in about 2–4 weeks", true],
            ["diet_only", "Dietary advice alone", false],
            ["iv_all", "Intravenous iron for everyone as first-line", false],
          ],
          explanation:
            "Oral iron is first-line; a rise in haemoglobin within a few weeks confirms response. Intravenous iron is reserved for intolerance or malabsorption.",
        },
      ),
      rubricItem(
        "fbc_source",
        "next_steps",
        "next",
        "Plans to investigate the heavy menstrual bleeding",
        2,
        "Plans gynaecological assessment of menorrhagia (e.g. history, examination, pelvic ultrasound).",
        {
          prompt: "How should the cause be addressed?",
          type: "single",
          options: [
            [
              "gynae",
              "Assess the heavy menstrual bleeding, for example with gynaecology review and pelvic ultrasound",
              true,
            ],
            ["nothing", "No further assessment once iron is started", false],
            ["marrow", "Arrange a bone marrow biopsy", false],
          ],
          explanation:
            "Treating the cause prevents recurrence; heavy menstrual bleeding warrants assessment.",
        },
      ),
      rubricItem(
        "fbc_gi_redflags",
        "next_steps",
        "next",
        "Screens for gastrointestinal blood loss and red flags",
        2,
        "Mentions asking about or investigating GI blood loss (black stools, weight loss, coeliac screen) if indicated.",
        {
          prompt: "Which additional step keeps her safe?",
          type: "single",
          options: [
            [
              "gi_screen",
              "Ask about gastrointestinal red flags and consider coeliac or GI investigation if the cause is unclear or iron fails",
              true,
            ],
            ["no_gi", "Gastrointestinal causes never need considering in young women", false],
            ["ct_all", "Arrange a CT scan for every patient with anaemia", false],
          ],
          explanation:
            "Even with an obvious cause, gastrointestinal loss and malabsorption should be considered if red flags are present or treatment fails.",
        },
        true,
      ),
    ],
  },
  examinerQuestions: [
    question(
      "fbc_thal",
      "Which result best distinguishes iron deficiency from thalassaemia trait here?",
      "single",
      [
        ["ferritin", "The low ferritin", true],
        ["platelets", "The platelet count", false],
        ["wcc", "The white cell count", false],
        ["hb", "The haemoglobin alone", false],
      ],
      "Both cause microcytosis, but ferritin is low in iron deficiency and usually normal in thalassaemia trait.",
      { focus: "interpretation" },
    ),
    question(
      "fbc_counselling",
      "What advice helps her take oral iron effectively? Select all that apply.",
      "multi",
      [
        ["vit_c", "Take it with water or orange juice rather than with tea", true],
        ["dark_stools", "Dark stools are expected and harmless", true],
        ["side_effects", "Report stomach upset; dosing can be adjusted", true],
        ["with_milk", "Take it with milk to protect the stomach", false],
      ],
      "Vitamin C enhances absorption; tea and milk reduce it. Dark stools and gastrointestinal upset are common.",
      { focus: "management" },
    ),
    question(
      "fbc_referral",
      "Which situation would most warrant urgent gastrointestinal investigation?",
      "single",
      [
        [
          "redflags",
          "Iron deficiency with weight loss, a change in bowel habit or black stools",
          true,
        ],
        ["menorrhagia", "Iron deficiency with clear menorrhagia and no other symptoms", false],
        ["diet", "Iron deficiency in a vegetarian with no symptoms", false],
      ],
      "Gastrointestinal red flags or unexplained iron deficiency (especially in men and postmenopausal women) need urgent investigation for malignancy.",
      { focus: "safety" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Hb 8.9 g/dL (low)",
      "MCV 68 fL and MCH 21 pg (microcytic, hypochromic)",
      "Ferritin 6 µg/L (low)",
      "Platelets 452 (mild reactive thrombocytosis)",
    ],
    diagnosis: "Iron-deficiency anaemia, most likely due to heavy menstrual bleeding",
    safetyPriorities: [
      "Consider gastrointestinal blood loss if red flags or treatment failure",
      "Treat the cause as well as the deficiency",
    ],
  },
};

export const CHEST_PAIN_IMAGING_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_002",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Tearing Chest Pain: Chest X-ray and ECG",
  setting: "Emergency department",
  scenario: {
    specialty: "Emergency medicine",
    system: "Cardiovascular",
    difficulty: "advanced",
    summary:
      "A 58-year-old man with hypertension has sudden tearing chest pain. Interpret his chest X-ray and ECG and decide what must happen next.",
    objectives: [
      "Interpret a chest radiograph and 12-lead ECG systematically",
      "Recognise features of acute aortic dissection",
      "Avoid treatment that would be dangerous in dissection",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Joseph Kiprono, aged 58, has a history of poorly controlled hypertension. He developed sudden, severe tearing chest pain radiating to his back one hour ago. His chest X-ray, ECG and observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the chest X-ray and ECG and recommend next steps.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "The chest X-ray, ECG and observations are on the desk. Please interpret them.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Chest X-ray and ECG interpretation",
  summary: {
    title: "Observations on arrival",
    body: "Sweaty and distressed. Pain 9/10, tearing, between the shoulder blades.",
    chips: ["HR 104/min", "BP right arm 182/104", "BP left arm 148/88", "SpO₂ 96%", "RR 22/min"],
  },
  materials: [
    {
      id: "cxr",
      kind: "image",
      title: "Chest radiograph (PA)",
      src: "/cases/case_002/type-a-dissection-cxr.jpg",
      altText:
        "Frontal chest radiograph showing a widened superior mediastinum with an enlarged, ill-defined aortic contour and an enlarged heart.",
      attribution:
        "Chest radiograph of a Stanford type A aortic dissection by J. Heuser, via Wikimedia Commons (CC BY-SA 3.0); numeric labels removed.",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:AoDiss_ChestXRay.jpg",
    },
    {
      id: "ecg",
      kind: "ecg",
      title: "12-lead ECG",
      ecg: { preset: "lvh_strain", heartRate: 104 },
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "104/min, regular", flag: "abnormal" },
        { label: "BP (right arm)", value: "182/104 mmHg", flag: "critical" },
        { label: "BP (left arm)", value: "148/88 mmHg", flag: "abnormal" },
        { label: "SpO₂", value: "96% on air", flag: "normal" },
        { label: "Respiratory rate", value: "22/min", flag: "abnormal" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Name a structured approach for each investigation.",
      "Check identity, projection and quality on the film; on the ECG, check rate, rhythm, axis, intervals, then waveforms.",
    ),
    DATA_SECTIONS.abnormalities(
      "Look at the mediastinum, then the ECG voltages and ST segments.",
      "A widened mediastinum with an abnormal aortic contour is a red flag for dissection. LVH with strain reflects chronic hypertension.",
    ),
    DATA_SECTIONS.interpretation(
      "Combine the pain, the blood pressures and the X-ray.",
      "Tearing pain to the back, an inter-arm blood pressure difference and a wide mediastinum strongly suggest acute aortic dissection.",
    ),
    DATA_SECTIONS.significance(
      "Consider what treatment could make this worse.",
      "Thrombolysis or anticoagulation can be fatal in aortic dissection.",
    ),
    DATA_SECTIONS.next(
      "Confirm the diagnosis and protect the aorta.",
      "Urgent CT aortography, analgesia, heart rate and blood pressure control, and cardiothoracic referral.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "cxr_approach",
        "systematic",
        "review",
        "Uses a structured approach to the X-ray and ECG",
        1,
        "Describes a structured approach (e.g. ABCDE for the X-ray; rate, rhythm, axis, intervals for the ECG).",
        {
          prompt: "Which approach is most appropriate?",
          type: "single",
          options: [
            [
              "structured",
              "Check identity and quality, then review the film systematically; read the ECG for rate, rhythm, axis, intervals and waveforms",
              true,
            ],
            ["spot", "Look for the single most obvious abnormality on each", false],
            ["report", "Wait for the formal radiology report", false],
          ],
          explanation: "A structured approach prevents satisfaction-of-search errors.",
        },
      ),
      rubricItem(
        "cxr_mediastinum",
        "abnormalities",
        "abnormalities",
        "Identifies a widened mediastinum with an abnormal aortic contour",
        3,
        "Widened superior mediastinum and/or abnormal, enlarged aortic knuckle/contour.",
        {
          prompt: "What is the key abnormality on the chest X-ray?",
          type: "single",
          options: [
            ["wide_mediastinum", "Widened mediastinum with an abnormal aortic contour", true],
            ["pneumothorax", "Right pneumothorax", false],
            ["consolidation", "Left lower lobe consolidation", false],
            ["normal", "No significant abnormality", false],
          ],
          explanation:
            "The superior mediastinum is widened with an enlarged, ill-defined aortic contour.",
        },
      ),
      rubricItem(
        "ecg_lvh",
        "abnormalities",
        "abnormalities",
        "Identifies sinus tachycardia with LVH and strain, without ST elevation",
        3,
        "Sinus tachycardia; left ventricular hypertrophy by voltage with lateral ST depression/T inversion (strain); no regional ST elevation.",
        {
          prompt: "What does the ECG show? Select all that apply.",
          type: "multi",
          options: [
            ["tachy", "Sinus tachycardia", true],
            ["lvh", "Left ventricular hypertrophy with strain pattern", true],
            ["no_stemi", "No regional ST elevation", true],
            ["stemi", "Inferior ST-elevation myocardial infarction", false],
            ["af", "Atrial fibrillation", false],
          ],
          explanation:
            "LVH with strain reflects long-standing hypertension. The absence of ST elevation does not exclude dissection.",
        },
      ),
      rubricItem(
        "bp_difference",
        "abnormalities",
        "abnormalities",
        "Notes the significant inter-arm blood pressure difference",
        2,
        "Notes the systolic difference between arms (>20 mmHg).",
        {
          prompt: "What is significant about the blood pressures?",
          type: "single",
          options: [
            ["difference", "A difference of more than 20 mmHg between the arms", true],
            ["normal", "They are within normal limits", false],
            ["low", "He is hypotensive", false],
          ],
          explanation: "An inter-arm difference supports involvement of the aortic arch branches.",
        },
      ),
      rubricItem(
        "dissection_dx",
        "diagnosis",
        "interpretation",
        "Concludes suspected acute aortic dissection",
        3,
        "States acute aortic dissection (type A suspected) as the working diagnosis.",
        {
          prompt: "What is the most likely diagnosis?",
          type: "single",
          options: [
            ["dissection", "Acute aortic dissection", true],
            ["stemi", "ST-elevation myocardial infarction", false],
            ["pe", "Pulmonary embolism", false],
            ["msk", "Musculoskeletal chest pain", false],
          ],
          explanation:
            "Tearing pain to the back, an inter-arm BP difference and a widened mediastinum make dissection the leading diagnosis.",
        },
      ),
      rubricItem(
        "dissection_ddx",
        "diagnosis",
        "interpretation",
        "Names important alternative diagnoses",
        1,
        "Mentions acute coronary syndrome and/or pulmonary embolism as differentials.",
        {
          prompt: "Which alternatives should still be considered? Select all that apply.",
          type: "multi",
          options: [
            ["acs", "Acute coronary syndrome", true],
            ["pe", "Pulmonary embolism", true],
            ["gord", "Reflux as the leading cause", false],
          ],
          explanation:
            "ACS and PE are the main alternative life-threatening causes of acute chest pain.",
        },
      ),
      rubricItem(
        "no_thrombolysis",
        "significance",
        "significance",
        "Recognises that thrombolysis and anticoagulation must be avoided",
        3,
        "States that thrombolysis/anticoagulation are contraindicated or dangerous until dissection is excluded.",
        {
          prompt: "Which treatment would be dangerous?",
          type: "single",
          options: [
            [
              "avoid_lysis",
              "Thrombolysis or anticoagulation, which could cause fatal bleeding",
              true,
            ],
            [
              "give_lysis",
              "None — thrombolysis is appropriate for severe chest pain",
              false,
              "Recommended thrombolysis in suspected aortic dissection",
            ],
            ["analgesia", "Opioid analgesia", false],
          ],
          explanation: "Thrombolysis or anticoagulation in dissection can be fatal.",
        },
        true,
      ),
      rubricItem(
        "ct_aortogram",
        "next_steps",
        "next",
        "Requests urgent CT aortography",
        3,
        "Requests urgent CT angiography of the aorta (or transoesophageal echo if CT unavailable).",
        {
          prompt: "What is the most important next investigation?",
          type: "single",
          options: [
            ["cta", "Urgent CT aortography", true],
            ["exercise", "Exercise ECG", false],
            ["repeat_cxr", "Repeat chest X-ray tomorrow", false],
          ],
          explanation: "CT angiography confirms the diagnosis and classifies the dissection.",
        },
      ),
      rubricItem(
        "dissection_management",
        "next_steps",
        "next",
        "Plans analgesia, rate and BP control, and urgent specialist referral",
        2,
        "Mentions analgesia, heart-rate then blood-pressure control (e.g. IV beta-blocker) under senior guidance, and urgent cardiothoracic/vascular referral.",
        {
          prompt: "Which immediate actions are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["analgesia", "Give opioid analgesia", true],
            ["rate_bp", "Lower heart rate and blood pressure under senior guidance", true],
            ["refer", "Urgent cardiothoracic or vascular referral", true],
            [
              "discharge",
              "Discharge with antihypertensives",
              false,
              "Planned discharge of suspected aortic dissection",
            ],
          ],
          explanation:
            "Reducing shear stress and urgent surgical referral are priorities, especially for type A dissection.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "dissection_classification",
      "Why does it matter whether the dissection involves the ascending aorta?",
      "single",
      [
        ["surgery", "Type A (ascending) dissection usually needs emergency surgery", true],
        ["no_difference", "It makes no difference to management", false],
        ["medical_only", "Type A is always managed medically", false],
      ],
      "Stanford type A dissection involves the ascending aorta and is a surgical emergency; type B is usually managed medically unless complicated.",
      { focus: "management" },
    ),
    question(
      "dissection_complications",
      "Which complications can dissection cause? Select all that apply.",
      "multi",
      [
        ["tamponade", "Cardiac tamponade", true],
        ["ar", "Aortic regurgitation", true],
        ["stroke", "Stroke or limb ischaemia", true],
        ["asthma", "Acute asthma", false],
      ],
      "Dissection can rupture into the pericardium, disrupt the aortic valve, or occlude branch vessels.",
      { focus: "reasoning" },
    ),
    question(
      "dissection_safety",
      "If this ECG showed ST elevation, what would still be essential before thrombolysis?",
      "single",
      [
        ["exclude_dissection", "Consider and exclude aortic dissection", true],
        ["give_now", "Nothing — give thrombolysis immediately", false],
        ["wait_troponin", "Wait 12 hours for a troponin", false],
      ],
      "Dissection can involve the coronary ostia and cause ST elevation; thrombolysis would be catastrophic.",
      { focus: "safety" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Widened mediastinum with an abnormal aortic contour on chest X-ray",
      "Sinus tachycardia with LVH and strain pattern, no ST elevation",
      "Inter-arm systolic difference of 34 mmHg",
    ],
    diagnosis: "Suspected acute aortic dissection",
    safetyPriorities: [
      "Avoid thrombolysis and anticoagulation",
      "Urgent CT aortography and cardiothoracic referral",
    ],
  },
};

export const ABG_DKA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_003",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Arterial Blood Gas: Breathless and Drowsy",
  setting: "Emergency department",
  scenario: {
    specialty: "Medicine",
    system: "Endocrine & acid–base",
    difficulty: "intermediate",
    summary:
      "A 19-year-old with type 1 diabetes is vomiting and breathing deeply. Interpret her arterial blood gas and electrolytes.",
    objectives: [
      "Interpret an arterial blood gas step by step",
      "Calculate and use the anion gap",
      "Recognise diabetic ketoacidosis and its immediate priorities",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Ms Faith Wambui, aged 19, has type 1 diabetes. She has vomited for two days, missed insulin doses and is now drowsy with deep, sighing breathing. Her arterial blood gas on room air and laboratory results are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the arterial blood gas and electrolytes.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "The blood gas and laboratory results are on the desk. Please interpret them.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Arterial blood gas interpretation",
  materials: [
    {
      id: "abg",
      kind: "lab_table",
      title: "Arterial blood gas (room air)",
      rows: [
        lab("pH", "7.08", "", "7.35–7.45", "critical"),
        lab("PaCO₂", "2.4", "kPa", "4.7–6.0", "low"),
        lab("PaO₂", "13.8", "kPa", "> 10.0"),
        lab("Bicarbonate", "8", "mmol/L", "22–26", "low"),
        lab("Base excess", "−20", "mmol/L", "−2 to +2", "low"),
        lab("Lactate", "2.1", "mmol/L", "0.5–2.0", "high"),
      ],
    },
    {
      id: "chemistry",
      kind: "lab_table",
      title: "Laboratory results",
      rows: [
        lab("Sodium", "132", "mmol/L", "135–145", "low"),
        lab("Potassium", "5.8", "mmol/L", "3.5–5.0", "high"),
        lab("Chloride", "98", "mmol/L", "98–106"),
        lab("Glucose", "28.4", "mmol/L", "4.0–7.8", "critical"),
        lab("Capillary ketones", "5.6", "mmol/L", "< 0.6", "critical"),
        lab("Creatinine", "118", "µmol/L", "45–90", "high"),
      ],
      footnote: "Example reference ranges only.",
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Oxygenation, pH, primary process, compensation.",
      "Assess oxygenation, then pH, then the primary disturbance, then compensation, then the anion gap.",
    ),
    DATA_SECTIONS.abnormalities(
      "Is the low PaCO₂ the cause or the response?",
      "Low pH with low bicarbonate is a metabolic acidosis; the low PaCO₂ is respiratory compensation (Kussmaul breathing).",
    ),
    DATA_SECTIONS.interpretation(
      "Calculate Na − (Cl + HCO₃).",
      "An anion gap of 26 is raised; with glucose 28.4 and ketones 5.6 this is diabetic ketoacidosis.",
    ),
    DATA_SECTIONS.significance(
      "Think about the potassium.",
      "Serum potassium is high, but total-body potassium is depleted and will fall rapidly with insulin.",
    ),
    DATA_SECTIONS.next(
      "What comes first, and what must be monitored?",
      "Fluid resuscitation, fixed-rate insulin per protocol, potassium replacement and close monitoring.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "abg_approach",
        "systematic",
        "review",
        "Uses a stepwise approach to the blood gas",
        1,
        "Describes oxygenation → pH → primary process → compensation → anion gap.",
        {
          prompt: "Which order is most appropriate?",
          type: "single",
          options: [
            [
              "stepwise",
              "Oxygenation, pH, primary disturbance, compensation, then anion gap",
              true,
            ],
            ["glucose_first", "Glucose first, then ignore the gas", false],
            ["co2_only", "Look only at the PaCO₂", false],
          ],
          explanation: "A stepwise approach avoids mistaking compensation for the primary problem.",
        },
      ),
      rubricItem(
        "abg_oxygenation",
        "systematic",
        "review",
        "Notes adequate oxygenation on room air",
        1,
        "PaO₂ 13.8 kPa on room air is adequate/normal.",
        {
          prompt: "How is her oxygenation?",
          type: "single",
          options: [
            ["normal", "Adequate on room air", true],
            ["hypoxic", "Severely hypoxic", false],
          ],
          explanation: "A PaO₂ of 13.8 kPa on room air is adequate.",
        },
      ),
      rubricItem(
        "abg_metabolic",
        "abnormalities",
        "abnormalities",
        "Identifies a severe metabolic acidosis",
        3,
        "Acidaemia (pH 7.08) with low bicarbonate/base excess: metabolic acidosis.",
        {
          prompt: "What is the primary disturbance?",
          type: "single",
          options: [
            ["met_acidosis", "Metabolic acidosis", true],
            ["resp_acidosis", "Respiratory acidosis", false],
            ["met_alkalosis", "Metabolic alkalosis", false],
            ["resp_alkalosis", "Respiratory alkalosis", false],
          ],
          explanation: "pH 7.08 with bicarbonate 8 mmol/L is a severe metabolic acidosis.",
        },
      ),
      rubricItem(
        "abg_compensation",
        "abnormalities",
        "abnormalities",
        "Recognises respiratory compensation",
        2,
        "Low PaCO₂ represents respiratory compensation (Kussmaul breathing).",
        {
          prompt: "What does the low PaCO₂ represent?",
          type: "single",
          options: [
            ["compensation", "Respiratory compensation (Kussmaul breathing)", true],
            ["primary", "A primary respiratory alkalosis that has caused the problem", false],
            ["error", "A laboratory error", false],
          ],
          explanation: "Deep, sighing breathing blows off CO₂ to partially compensate.",
        },
      ),
      rubricItem(
        "abg_anion_gap",
        "diagnosis",
        "interpretation",
        "Calculates a raised anion gap",
        2,
        "Anion gap = 132 − (98 + 8) = 26, raised.",
        {
          prompt: "What is the anion gap?",
          type: "single",
          options: [
            ["26", "26 mmol/L — raised", true],
            ["12", "12 mmol/L — normal", false],
            ["40", "40 mmol/L — raised", false],
          ],
          explanation: "Na − (Cl + HCO₃) = 132 − 106 = 26 mmol/L.",
        },
      ),
      rubricItem(
        "abg_dka",
        "diagnosis",
        "interpretation",
        "Concludes diabetic ketoacidosis",
        3,
        "States diabetic ketoacidosis (raised anion gap acidosis with hyperglycaemia and ketonaemia).",
        {
          prompt: "What is the diagnosis?",
          type: "single",
          options: [
            ["dka", "Diabetic ketoacidosis", true],
            ["hhs", "Hyperosmolar hyperglycaemic state without ketosis", false],
            ["lactic", "Lactic acidosis from sepsis", false],
          ],
          explanation:
            "Ketones > 3 mmol/L, glucose > 11 mmol/L and bicarbonate < 15 mmol/L confirm DKA.",
        },
      ),
      rubricItem(
        "abg_potassium",
        "significance",
        "significance",
        "Explains that total-body potassium is depleted despite a high serum level",
        2,
        "Recognises total-body potassium depletion; potassium will fall with insulin and must be monitored/replaced.",
        {
          prompt: "What is important about the potassium of 5.8?",
          type: "single",
          options: [
            [
              "depleted",
              "Total-body potassium is depleted; levels will fall once insulin starts",
              true,
            ],
            ["overload", "She has potassium overload and needs potassium binders", false],
            ["ignore", "It is not relevant to treatment", false],
          ],
          explanation:
            "Acidosis and insulin deficiency shift potassium out of cells; insulin drives it back in.",
        },
      ),
      rubricItem(
        "abg_severity",
        "significance",
        "significance",
        "Recognises severe DKA needing high-dependency care",
        1,
        "pH < 7.1 / bicarbonate < 5–10 / drowsiness indicates severe DKA needing senior/HDU input.",
        {
          prompt: "How severe is this episode?",
          type: "single",
          options: [
            ["severe", "Severe — involve seniors and consider high-dependency care", true],
            ["mild", "Mild — manage on the general ward with oral fluids", false],
          ],
          explanation: "pH below 7.1 and reduced consciousness are markers of severe DKA.",
        },
      ),
      rubricItem(
        "abg_management",
        "next_steps",
        "next",
        "Prioritises fluids, fixed-rate insulin and potassium per protocol with close monitoring",
        3,
        "IV fluid resuscitation first; fixed-rate IV insulin; potassium replacement guided by levels; hourly glucose/ketones; treat precipitant.",
        {
          prompt: "Which immediate actions are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["fluids", "Intravenous fluid resuscitation", true],
            ["insulin", "Fixed-rate intravenous insulin infusion per protocol", true],
            [
              "monitor",
              "Hourly glucose and ketones, with regular potassium checks and replacement",
              true,
            ],
            [
              "insulin_only",
              "Insulin bolus before any fluids",
              false,
              "Started insulin before fluid resuscitation in DKA",
            ],
            ["bicarb", "Routine intravenous sodium bicarbonate", false],
          ],
          explanation:
            "Fluids come first; fixed-rate insulin follows. Potassium must be monitored and replaced. Bicarbonate is not routinely recommended.",
        },
        true,
      ),
    ],
  },
  examinerQuestions: [
    question(
      "dka_criteria",
      "Which findings together confirm DKA? Select all that apply.",
      "multi",
      [
        ["ketones", "Ketones above 3 mmol/L", true],
        ["glucose", "Glucose above 11 mmol/L or known diabetes", true],
        ["acidosis", "Bicarbonate below 15 mmol/L and/or pH below 7.3", true],
        ["lactate", "Lactate above 4 mmol/L", false],
      ],
      "DKA is defined by ketonaemia, hyperglycaemia (or known diabetes) and metabolic acidosis.",
      { focus: "interpretation" },
    ),
    question(
      "dka_precipitants",
      "Which precipitants should be looked for? Select all that apply.",
      "multi",
      [
        ["missed_insulin", "Missed insulin doses", true],
        ["infection", "Infection", true],
        ["new_meds", "New medicines, such as steroids", true],
        ["exercise", "Regular moderate exercise", false],
      ],
      "Missed insulin and infection are the commonest precipitants.",
      { focus: "reasoning" },
    ),
    question(
      "dka_safety",
      "Which complication of treatment is most important to monitor for?",
      "single",
      [
        ["hypokalaemia", "Hypokalaemia once insulin starts", true],
        ["hypernatraemia", "Hypernatraemia from oral intake", false],
        ["polycythaemia", "Polycythaemia", false],
      ],
      "Insulin drives potassium into cells; dangerous hypokalaemia can follow without monitoring and replacement. Hypoglycaemia and cerebral oedema (especially in young people) are also important.",
      { focus: "safety" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "pH 7.08, HCO₃ 8, PaCO₂ 2.4: severe metabolic acidosis with respiratory compensation",
      "Anion gap 26 (raised)",
      "Glucose 28.4 and ketones 5.6",
      "Potassium 5.8 with total-body depletion",
    ],
    diagnosis: "Severe diabetic ketoacidosis precipitated by missed insulin",
    safetyPriorities: [
      "Fluids before insulin",
      "Monitor and replace potassium",
      "Senior/high-dependency care for severe DKA",
    ],
  },
};
