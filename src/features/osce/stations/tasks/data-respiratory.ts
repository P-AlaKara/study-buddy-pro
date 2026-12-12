import type { OsceTaskStation } from "../../task-schema.js";
import { question } from "../authoring.js";
import { DATA_CRITERIA, DATA_SECTIONS, DR_AMBROSE_ACTOR, lab, rubricItem } from "./authoring.js";

export const ABG_TYPE2_FAILURE_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_010",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Arterial Blood Gas: Drowsy with COPD",
  setting: "Emergency department",
  scenario: {
    specialty: "Medicine",
    system: "Respiratory",
    difficulty: "intermediate",
    summary:
      "A 68-year-old man with severe COPD has become drowsy after high-flow oxygen in the ambulance. Interpret his blood gas and correct the oxygen therapy safely.",
    objectives: [
      "Interpret an arterial blood gas systematically, including compensation",
      "Recognise acute-on-chronic hypercapnic respiratory failure",
      "Prescribe controlled oxygen and know when to start non-invasive ventilation",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Simon Kipchumba, aged 68, has severe COPD (FEV₁ 38% predicted) and three days of increased breathlessness and green sputum. The ambulance crew gave him 15 L/min of oxygen through a non-rebreathe mask; he has become drowsy. His arterial blood gas on that oxygen and his observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the blood gas and recommend immediate management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here's his gas, taken on 15 litres. What's going on?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Blood gas interpretation",
  materials: [
    {
      id: "abg",
      kind: "lab_table",
      title: "Arterial blood gas (15 L/min via non-rebreathe mask)",
      rows: [
        lab("pH", "7.24", "", "7.35–7.45", "critical"),
        lab("PaCO₂", "9.8", "kPa", "4.7–6.0", "critical"),
        lab("PaO₂", "18.2", "kPa", "10.0–13.0 on air", "high"),
        lab("Bicarbonate", "31", "mmol/L", "22–26", "high"),
        lab("Base excess", "+5", "mmol/L", "−2 to +2", "high"),
        lab("Lactate", "1.4", "mmol/L", "0.5–2.0"),
      ],
      footnote:
        "Example reference ranges only. His bicarbonate at a clinic visit last year was 30 mmol/L.",
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Respiratory rate", value: "16/min, shallow", flag: "abnormal" },
        { label: "SpO₂", value: "99% on 15 L/min", flag: "abnormal" },
        { label: "Heart rate", value: "102/min", flag: "abnormal" },
        { label: "Blood pressure", value: "138/82 mmHg", flag: "normal" },
        { label: "Temperature", value: "37.9 °C", flag: "abnormal" },
        { label: "Consciousness", value: "Drowsy, GCS 13", flag: "critical" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Note the inspired oxygen, then oxygenation, pH, CO₂ and bicarbonate.",
      "Interpret PaO₂ in light of the inspired oxygen, then pH, the primary process and compensation.",
    ),
    DATA_SECTIONS.abnormalities(
      "Which way is the pH, and which value explains it?",
      "Acidaemia with a high PaCO₂ (respiratory acidosis), a raised bicarbonate, and a PaO₂ that is high for a COPD patient.",
    ),
    DATA_SECTIONS.interpretation(
      "Is the bicarbonate rise enough to normalise the pH?",
      "Acute-on-chronic respiratory acidosis: chronic retention (raised bicarbonate) with an acute rise in CO₂ — type 2 respiratory failure.",
    ),
    DATA_SECTIONS.significance(
      "Why has he become drowsy?",
      "Excess oxygen in a CO₂ retainer worsens hypercapnia (V/Q mismatch, Haldane effect), causing CO₂ narcosis.",
    ),
    DATA_SECTIONS.next(
      "Target saturations, nebulisers, and when to escalate.",
      "Controlled oxygen to 88–92% via Venturi mask, bronchodilators, steroids, antibiotics, repeat gas in 30–60 minutes, and NIV if acidosis persists.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "t2_approach",
        "systematic",
        "review",
        "Notes the inspired oxygen and interprets systematically",
        1,
        "Mentions the FiO₂ (15 L/min) before interpreting PaO₂; then pH, PaCO₂, HCO₃⁻, compensation.",
        {
          prompt: "What must you know before interpreting the PaO₂?",
          type: "single",
          options: [
            ["fio2", "How much oxygen he was breathing when the sample was taken", true],
            ["age", "His age only", false],
            ["nothing", "Nothing; PaO₂ is interpreted the same way on any oxygen", false],
          ],
          explanation:
            "A PaO₂ of 18.2 kPa on 15 L/min is far lower than expected for that inspired oxygen, and higher than a COPD patient needs.",
        },
      ),
      rubricItem(
        "t2_abnormal",
        "abnormalities",
        "abnormalities",
        "Identifies acidaemia with a high PaCO₂ and raised bicarbonate",
        3,
        "pH 7.24 (acidaemia), PaCO₂ 9.8 (hypercapnia), HCO₃⁻ 31 (raised), PaO₂ above the COPD target.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["acidaemia", "Acidaemia (pH 7.24)", true],
            ["hypercapnia", "Hypercapnia (PaCO₂ 9.8 kPa)", true],
            ["bicarb", "Raised bicarbonate", true],
            ["hypoxia", "Severe hypoxaemia on this oxygen", false],
            ["lactate", "Raised lactate", false],
          ],
          explanation:
            "He is not hypoxaemic on this oxygen — he is over-oxygenated. The lactate is normal.",
        },
      ),
      rubricItem(
        "t2_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses acute-on-chronic respiratory acidosis (type 2 respiratory failure)",
        3,
        "Respiratory acidosis with partial metabolic compensation from chronic retention, now acutely decompensated: acute-on-chronic type 2 respiratory failure.",
        {
          prompt: "What is the overall interpretation?",
          type: "single",
          options: [
            [
              "acute_chronic",
              "Acute-on-chronic respiratory acidosis (type 2 respiratory failure)",
              true,
            ],
            ["metabolic", "Metabolic acidosis with respiratory compensation", false],
            ["compensated", "Fully compensated chronic respiratory acidosis", false],
            ["type1", "Type 1 respiratory failure", false],
          ],
          explanation:
            "A chronically raised bicarbonate (30 last year) shows long-standing CO₂ retention; the low pH shows an acute rise on top.",
        },
      ),
      rubricItem(
        "t2_cause",
        "significance",
        "significance",
        "Links the drowsiness to excess oxygen causing CO₂ retention",
        3,
        "Uncontrolled high-flow oxygen in a hypercapnic COPD patient worsens CO₂ retention → narcosis; exacerbation (infective) is the trigger.",
        {
          prompt: "Why has he become drowsy?",
          type: "single",
          options: [
            [
              "o2_narcosis",
              "High-flow oxygen has worsened his CO₂ retention, causing CO₂ narcosis",
              true,
            ],
            ["stroke", "He has had a stroke", false],
            ["hypoxia", "He is profoundly hypoxic", false],
          ],
          explanation:
            "In CO₂ retainers, excess oxygen worsens ventilation–perfusion mismatch and reduces CO₂ carriage (Haldane effect); loss of hypoxic drive plays a smaller part.",
        },
      ),
      rubricItem(
        "t2_oxygen",
        "next_steps",
        "next",
        "Titrates oxygen down to a target of 88–92% via a Venturi mask, without stopping it abruptly",
        3,
        "Switch to 24–28% Venturi, target SpO₂ 88–92%; do not remove oxygen entirely (rebound hypoxaemia).",
        {
          prompt: "How should his oxygen be changed?",
          type: "single",
          options: [
            ["venturi", "Reduce to a 24–28% Venturi mask, targeting saturations of 88–92%", true],
            [
              "stop",
              "Stop the oxygen completely",
              false,
              "Abruptly stopping oxygen can cause dangerous rebound hypoxaemia.",
            ],
            [
              "continue",
              "Continue 15 L/min because his saturation is good",
              false,
              "Continuing uncontrolled oxygen will worsen his hypercapnia and acidosis.",
            ],
          ],
          explanation:
            "Controlled oxygen to a target range is the key immediate step in hypercapnic COPD.",
        },
        true,
      ),
      rubricItem(
        "t2_treatment",
        "next_steps",
        "next",
        "Gives exacerbation treatment and repeats the gas, escalating to NIV if acidosis persists",
        3,
        "Nebulised salbutamol and ipratropium (air-driven), prednisolone, antibiotics for purulent sputum; repeat ABG in 30–60 min; NIV if pH < 7.35 and PaCO₂ > 6.5 kPa despite optimal therapy; agree ceiling of care.",
        {
          prompt: "Which further steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["nebs", "Air-driven nebulised bronchodilators", true],
            ["steroids", "Oral prednisolone", true],
            ["abx", "Antibiotics for purulent sputum", true],
            ["niv", "Repeat the gas, and start NIV if acidosis persists despite treatment", true],
            ["sedation", "A sedative to calm his breathing", false],
          ],
          explanation:
            "NIV is indicated for persistent respiratory acidosis (pH < 7.35, PaCO₂ > 6.5 kPa) after optimal medical therapy. Sedatives worsen hypoventilation.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "t2_niv_ci",
      "Which would make you cautious about starting NIV, or prompt you to consider intubation instead? Select all that apply.",
      "multi",
      [
        ["airway", "Inability to protect the airway", true],
        ["vomiting", "Persistent vomiting", true],
        ["ptx", "An undrained pneumothorax", true],
        ["acidosis", "A pH of 7.30", false],
      ],
      "A pH of 7.30 with hypercapnia is an indication for NIV, not a contraindication.",
      { focus: "safety" },
    ),
    question(
      "t2_target",
      "Why is the target saturation 88–92% in this patient?",
      "single",
      [
        ["co2", "Higher saturations increase the risk of worsening hypercapnic acidosis", true],
        ["toxicity", "Oxygen is toxic to the lungs at any level", false],
        ["cost", "To save oxygen", false],
      ],
      "In patients at risk of hypercapnia, a lower target balances adequate oxygen delivery against CO₂ retention.",
      { focus: "reasoning" },
    ),
    question(
      "t2_alert",
      "What would prevent this happening at his next exacerbation?",
      "single",
      [
        ["card", "An oxygen alert card and an individual target range in his records", true],
        ["no_oxygen", "Telling paramedics never to give him oxygen", false],
        ["home_o2", "High-flow oxygen at home", false],
      ],
      "Alert cards tell ambulance and emergency staff his target saturations so oxygen is controlled from the start.",
      { focus: "management" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "pH 7.24, PaCO₂ 9.8 kPa, HCO₃⁻ 31 mmol/L",
      "PaO₂ 18.2 kPa on 15 L/min; SpO₂ 99%",
      "Drowsy, GCS 13; shallow breathing",
    ],
    diagnosis:
      "Acute-on-chronic hypercapnic (type 2) respiratory failure in an infective COPD exacerbation, worsened by uncontrolled oxygen",
    safetyPriorities: [
      "Titrate oxygen to 88–92% without stopping it abruptly",
      "Repeat the gas and escalate to NIV if acidosis persists",
    ],
  },
};

export const SPIROMETRY_ASTHMA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_012",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Spirometry: Episodic Wheeze",
  setting: "Respiratory clinic",
  scenario: {
    specialty: "Medicine",
    system: "Respiratory",
    difficulty: "beginner",
    summary:
      "A 24-year-old student has episodic wheeze and night-time cough. Interpret her spirometry before and after a bronchodilator, with her FeNO and eosinophil count.",
    objectives: [
      "Read FEV₁, FVC and the FEV₁/FVC ratio against predicted values",
      "Identify an obstructive pattern and significant reversibility",
      "Start safe, anti-inflammatory asthma treatment",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Ms Brenda Chepkoech, aged 24, is a nursing student with a year of episodic wheeze, night-time cough and breathlessness with exercise and dust. She had eczema as a child and has never smoked. Her spirometry, FeNO and blood eosinophil count are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the spirometry and recommend management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here are her lung function results. What do they show?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Spirometry interpretation",
  materials: [
    {
      id: "spirometry",
      kind: "lab_table",
      title: "Spirometry (three acceptable, repeatable blows)",
      rows: [
        lab("FEV₁ before bronchodilator", "2.10", "L", "Predicted 3.10 (68%)", "low"),
        lab("FVC before bronchodilator", "3.40", "L", "Predicted 3.70 (92%)"),
        lab("FEV₁/FVC before bronchodilator", "0.62", "", "Lower limit of normal 0.75", "low"),
        lab("FEV₁ 15 min after salbutamol 400 µg", "2.66", "L", "86% predicted"),
        lab("FVC after salbutamol", "3.50", "L", "95% predicted"),
        lab("FEV₁/FVC after salbutamol", "0.76", "", "Lower limit of normal 0.75"),
      ],
      footnote: "Example predicted values only.",
    },
    {
      id: "inflammation",
      kind: "lab_table",
      title: "Airway inflammation tests",
      rows: [
        lab("FeNO", "58", "ppb", "< 40 (≥ 50 supports asthma in adults)", "high"),
        lab("Blood eosinophils", "0.6", "× 10⁹/L", "0.0–0.4", "high"),
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Is the test reliable, and what are the predicted values?",
      "Check acceptability and repeatability, then compare FEV₁, FVC and the ratio with predicted values and the lower limit of normal.",
    ),
    DATA_SECTIONS.abnormalities(
      "Which is reduced: FEV₁, FVC, or both? Then compare before and after.",
      "FEV₁ reduced with a normal FVC and a low ratio; FEV₁ rises by 560 mL (27%) after salbutamol.",
    ),
    DATA_SECTIONS.interpretation(
      "Obstructive or restrictive, and is it reversible?",
      "Obstructive pattern with significant reversibility, supported by a raised FeNO and eosinophils: asthma.",
    ),
    DATA_SECTIONS.significance(
      "What do the FeNO and eosinophils add?",
      "They show eosinophilic (type 2) airway inflammation, which predicts a good response to inhaled corticosteroids.",
    ),
    DATA_SECTIONS.next(
      "Which treatment is safe from day one?",
      "Inhaled corticosteroid-containing treatment (for example as-needed or maintenance ICS–formoterol), never a reliever alone, with technique checks and a written action plan.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "spiro_quality",
        "systematic",
        "review",
        "Checks test quality and compares with predicted values",
        1,
        "Mentions acceptable/repeatable blows and using % predicted and the lower limit of normal.",
        {
          prompt: "What should you check first?",
          type: "single",
          options: [
            [
              "quality",
              "That the blows were acceptable and repeatable, then compare with predicted values",
              true,
            ],
            ["ratio_only", "Only the FEV₁/FVC ratio", false],
            ["peak", "The peak flow reading alone", false],
          ],
          explanation:
            "Poor technique produces misleading results; predicted values depend on age, sex, height and ethnicity.",
        },
      ),
      rubricItem(
        "spiro_obstruction",
        "abnormalities",
        "abnormalities",
        "Identifies a reduced FEV₁, normal FVC and low FEV₁/FVC ratio",
        3,
        "FEV₁ 68% predicted, FVC 92% predicted, ratio 0.62 (< LLN 0.75).",
        {
          prompt: "What do the pre-bronchodilator results show? Select all that apply.",
          type: "multi",
          options: [
            ["fev1", "Reduced FEV₁ (68% predicted)", true],
            ["fvc", "Normal FVC", true],
            ["ratio", "FEV₁/FVC ratio below the lower limit of normal", true],
            ["fvc_low", "Reduced FVC with a high ratio", false],
          ],
          explanation: "A reduced ratio with a preserved FVC is an obstructive pattern.",
        },
      ),
      rubricItem(
        "spiro_reversibility",
        "abnormalities",
        "abnormalities",
        "Identifies significant reversibility (FEV₁ rise of 560 mL, 27%)",
        2,
        "FEV₁ increases from 2.10 to 2.66 L: +560 mL and +27%, exceeding 12% and 200 mL; ratio normalises.",
        {
          prompt: "What happens after salbutamol?",
          type: "single",
          options: [
            [
              "significant",
              "FEV₁ rises by 560 mL (27%), which is significant reversibility, and the ratio normalises",
              true,
            ],
            ["none", "No meaningful change", false],
            ["fvc_only", "Only the FVC improves", false],
          ],
          explanation:
            "An FEV₁ rise of at least 12% and 200 mL is significant bronchodilator reversibility.",
        },
      ),
      rubricItem(
        "spiro_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses asthma",
        3,
        "Reversible airflow obstruction with raised FeNO and eosinophils in a young atopic non-smoker: asthma.",
        {
          prompt: "What is the most likely diagnosis?",
          type: "single",
          options: [
            ["asthma", "Asthma", true],
            ["copd", "COPD", false],
            ["ild", "Interstitial lung disease", false],
            ["normal", "Normal lung function", false],
          ],
          explanation:
            "COPD shows obstruction that is not fully reversible in a smoker; interstitial lung disease is restrictive.",
        },
      ),
      rubricItem(
        "spiro_inflammation",
        "significance",
        "significance",
        "Interprets the raised FeNO and eosinophils as type 2 inflammation that should respond to inhaled steroids",
        2,
        "FeNO 58 ppb and eosinophils 0.6 indicate eosinophilic airway inflammation → steroid-responsive.",
        {
          prompt: "What do the FeNO and eosinophil count add?",
          type: "single",
          options: [
            [
              "type2",
              "Evidence of eosinophilic airway inflammation that should respond to inhaled corticosteroids",
              true,
            ],
            ["infection", "Evidence of bacterial infection", false],
            ["nothing", "Nothing useful", false],
          ],
          explanation:
            "Raised FeNO and blood eosinophils support the diagnosis and predict steroid responsiveness.",
        },
      ),
      rubricItem(
        "spiro_treatment",
        "next_steps",
        "next",
        "Starts inhaled corticosteroid-containing treatment, never a reliever alone",
        3,
        "Low-dose ICS–formoterol as needed (or maintenance ICS with reliever) per guideline; not SABA alone.",
        {
          prompt: "What treatment should she start?",
          type: "single",
          options: [
            [
              "ics",
              "Inhaled corticosteroid-containing treatment, such as low-dose ICS–formoterol",
              true,
            ],
            [
              "saba_only",
              "A salbutamol inhaler alone, as needed",
              false,
              "Reliever-only treatment increases the risk of severe and fatal asthma attacks.",
            ],
            ["oral_steroids", "Long-term oral prednisolone", false],
          ],
          explanation:
            "Every adult with asthma should receive inhaled corticosteroid; SABA-only treatment is no longer recommended.",
        },
        true,
      ),
      rubricItem(
        "spiro_support",
        "next_steps",
        "next",
        "Checks inhaler technique, gives a written action plan and arranges review",
        2,
        "Technique check, personalised asthma action plan, trigger advice, review in 4–8 weeks.",
        {
          prompt: "Which other steps are important? Select all that apply.",
          type: "multi",
          options: [
            ["technique", "Check inhaler technique", true],
            ["plan", "Give a written asthma action plan", true],
            ["review", "Review control in a few weeks", true],
            ["avoid_exercise", "Advise her to avoid all exercise", false],
          ],
          explanation:
            "Good technique, self-management and review improve control. Exercise is encouraged once asthma is controlled.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "spiro_reversible_def",
      "What defines significant bronchodilator reversibility in adults?",
      "single",
      [
        ["12_200", "An FEV₁ increase of at least 12% and at least 200 mL", true],
        ["5", "An FEV₁ increase of 5%", false],
        ["fvc", "Any increase in FVC", false],
      ],
      "Both a relative (12%) and an absolute (200 mL) increase are needed to exceed measurement variability.",
      { focus: "interpretation" },
    ),
    question(
      "spiro_restrictive",
      "Which pattern would you expect in pulmonary fibrosis?",
      "single",
      [
        ["restrictive", "Reduced FVC and FEV₁ with a normal or raised FEV₁/FVC ratio", true],
        ["obstructive", "Reduced FEV₁/FVC ratio", false],
        ["normal", "Normal spirometry", false],
      ],
      "Restrictive disease reduces lung volumes proportionally, so the ratio is preserved or raised.",
      { focus: "differentials" },
    ),
    question(
      "spiro_saba",
      "Why is reliever-only (SABA) treatment avoided?",
      "single",
      [
        [
          "risk",
          "It treats symptoms without the underlying inflammation and is linked to severe attacks and asthma deaths",
          true,
        ],
        ["expensive", "It is too expensive", false],
        ["ineffective", "Salbutamol does not relieve symptoms", false],
      ],
      "High SABA use without inhaled steroid is a marker of poor control and risk of death.",
      { focus: "safety" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "FEV₁ 2.10 L (68%), FVC 3.40 L (92%), ratio 0.62",
      "Post-bronchodilator FEV₁ 2.66 L (+560 mL, +27%), ratio 0.76",
      "FeNO 58 ppb; eosinophils 0.6 × 10⁹/L",
    ],
    diagnosis:
      "Asthma: obstructive spirometry with significant reversibility and type 2 inflammation",
    safetyPriorities: ["Start inhaled corticosteroid-containing treatment; never SABA alone"],
  },
};

export const PNEUMOTHORAX_CXR_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_014",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Chest X-ray: Sudden Pleuritic Chest Pain",
  setting: "Emergency department",
  scenario: {
    specialty: "Emergency medicine",
    system: "Respiratory",
    difficulty: "beginner",
    summary:
      "A tall 22-year-old smoker has sudden right-sided chest pain and breathlessness. Interpret his chest X-ray, judge its severity and plan safe management.",
    objectives: [
      "Describe a chest radiograph systematically",
      "Recognise and size a pneumothorax and exclude tension",
      "Choose management for a symptomatic primary spontaneous pneumothorax",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Victor Kimani, aged 22, is tall and thin and smokes. Six hours ago he developed sudden right-sided pleuritic chest pain and breathlessness while sitting at his desk. He has no lung disease. His erect PA chest X-ray and observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the chest X-ray and recommend management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here's his chest film. Present it to me.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Chest radiograph interpretation",
  materials: [
    {
      id: "cxr",
      kind: "image",
      title: "Chest radiograph (PA, erect)",
      src: "/osce/right-pneumothorax-cxr.jpg",
      altText:
        "Erect frontal chest radiograph of a young man. The right lung has collapsed towards the hilum with a visible pleural edge, and there are no lung markings in the right hemithorax lateral to it. The left lung is clear. The trachea and mediastinum are central.",
      attribution:
        "Chest radiograph of a 23-year-old man with a pneumothorax by Lucien Monfils, via Wikimedia Commons (CC BY-SA 3.0); text label removed and resized.",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Pneu.jpg",
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Heart rate", value: "108/min", flag: "abnormal" },
        { label: "Blood pressure", value: "124/76 mmHg", flag: "normal" },
        { label: "Respiratory rate", value: "26/min", flag: "abnormal" },
        { label: "SpO₂", value: "92% on air", flag: "abnormal" },
        { label: "Temperature", value: "36.8 °C", flag: "normal" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Patient, projection and quality, then airway, breathing, circulation, diaphragm and everything else.",
      "Confirm the patient, projection (PA erect) and adequacy, then review systematically.",
    ),
    DATA_SECTIONS.abnormalities(
      "Follow the right lung edge. What lies lateral to it?",
      "A visible visceral pleural edge with no lung markings beyond it; the right lung is collapsed towards the hilum. Trachea and mediastinum central.",
    ),
    DATA_SECTIONS.interpretation(
      "Name it, size it, and say whether it is under tension.",
      "Large right-sided primary spontaneous pneumothorax (rim > 2 cm at the hilum) without radiological or clinical tension.",
    ),
    DATA_SECTIONS.significance(
      "He is breathless and hypoxic.",
      "A large, symptomatic pneumothorax needs intervention; tension would need immediate decompression.",
    ),
    DATA_SECTIONS.next(
      "Which intervention, and what advice?",
      "Oxygen, analgesia, needle aspiration or an ambulatory device (or a small-bore chest drain) per local practice, repeat X-ray, smoking cessation, and no flying until resolved.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "ptx_approach",
        "systematic",
        "review",
        "Confirms the patient, projection and quality, then reviews systematically",
        1,
        "Mentions patient details, PA erect projection, adequacy (rotation, inspiration, exposure), then a systematic review.",
        {
          prompt: "How should you present this film?",
          type: "single",
          options: [
            [
              "systematic",
              "Patient, date, projection and quality, then a systematic review of the film",
              true,
            ],
            ["spot", "Name the most obvious abnormality only", false],
            ["report", "Wait for the radiologist's report", false],
          ],
          explanation:
            "A systematic approach finds the main abnormality and any second one, such as a fluid level or rib fracture.",
        },
      ),
      rubricItem(
        "ptx_findings",
        "abnormalities",
        "abnormalities",
        "Identifies a visible pleural edge with absent lung markings beyond it on the right",
        3,
        "Right visceral pleural line; no peripheral lung markings; collapsed right lung towards the hilum; left lung clear.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["edge", "A visible pleural edge on the right", true],
            ["no_markings", "No lung markings lateral to the edge", true],
            ["collapse", "The right lung collapsed towards the hilum", true],
            ["consolidation", "Right lower lobe consolidation with air bronchograms", false],
            ["effusion", "A large left pleural effusion", false],
          ],
          explanation:
            "The dense area by the right heart border is the collapsed lung, not consolidation.",
        },
      ),
      rubricItem(
        "ptx_tension",
        "abnormalities",
        "abnormalities",
        "States there are no radiological signs of tension",
        1,
        "Trachea and mediastinum central, no mediastinal shift; normal BP.",
        {
          prompt: "Is there evidence of tension?",
          type: "single",
          options: [
            [
              "no_tension",
              "No: the trachea and mediastinum are central and he is not hypotensive",
              true,
            ],
            ["tension", "Yes: there is marked mediastinal shift to the left", false],
          ],
          explanation:
            "Tension is a clinical diagnosis (hypotension, distress, tracheal deviation) and should never wait for an X-ray.",
        },
      ),
      rubricItem(
        "ptx_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses a large right primary spontaneous pneumothorax",
        3,
        "Large (> 2 cm interpleural distance at the hilum) right primary spontaneous pneumothorax.",
        {
          prompt: "What is the diagnosis?",
          type: "single",
          options: [
            ["large_psp", "Large right primary spontaneous pneumothorax", true],
            ["small_psp", "Small right pneumothorax", false],
            ["secondary", "Secondary pneumothorax due to COPD", false],
            ["bulla", "A giant bulla", false],
          ],
          explanation:
            "He has no lung disease, so it is primary. A rim of more than 2 cm at the level of the hilum is large.",
        },
      ),
      rubricItem(
        "ptx_significance",
        "significance",
        "significance",
        "Recognises that a large symptomatic pneumothorax needs intervention",
        2,
        "Breathless, SpO₂ 92%, large: intervene rather than observe or discharge.",
        {
          prompt: "What does this mean for him?",
          type: "single",
          options: [
            [
              "intervene",
              "He needs intervention because it is large and he is symptomatic and hypoxic",
              true,
            ],
            [
              "discharge",
              "He can go home with analgesia and return if worse",
              false,
              "Discharging a breathless, hypoxic patient with a large pneumothorax risks deterioration.",
            ],
          ],
          explanation:
            "Conservative management is reserved for minimally symptomatic patients; he is breathless and hypoxic.",
        },
        true,
      ),
      rubricItem(
        "ptx_management",
        "next_steps",
        "next",
        "Gives oxygen and analgesia, and arranges needle aspiration or a drain with a repeat X-ray",
        3,
        "Oxygen, analgesia; needle aspiration or ambulatory device per local practice, chest drain if that fails; repeat CXR; senior review.",
        {
          prompt: "Which steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["oxygen", "Oxygen to correct hypoxaemia, and analgesia", true],
            ["aspirate", "Needle aspiration or an ambulatory device, per local practice", true],
            ["drain", "A small-bore chest drain if that fails", true],
            ["repeat_cxr", "A repeat chest X-ray after the procedure", true],
            ["large_drain", "A large-bore surgical drain as first-line", false],
          ],
          explanation:
            "Small-bore approaches are first-line; large-bore drains are not needed for an uncomplicated pneumothorax.",
        },
      ),
      rubricItem(
        "ptx_advice",
        "next_steps",
        "next",
        "Advises on smoking, flying and recurrence",
        1,
        "Stop smoking (tobacco and cannabis); no flying until confirmed resolution; avoid diving; seek help for new breathlessness.",
        {
          prompt: "Which advice should he receive?",
          type: "single",
          options: [
            [
              "advice",
              "Stop smoking, avoid flying until resolution is confirmed, and return urgently if breathless",
              true,
            ],
            ["fly", "He may fly tomorrow", false],
            ["no_advice", "No advice is needed after treatment", false],
          ],
          explanation:
            "Smoking increases recurrence; air travel with an unresolved pneumothorax risks expansion.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "ptx_tension_signs",
      "Which features suggest tension pneumothorax? Select all that apply.",
      "multi",
      [
        ["hypotension", "Hypotension", true],
        ["trachea", "Tracheal deviation away from the affected side", true],
        ["distress", "Severe distress and rising heart rate", true],
        ["fever", "Fever", false],
      ],
      "Tension pneumothorax needs immediate decompression before imaging.",
      { focus: "safety" },
    ),
    question(
      "ptx_decompress",
      "Where is needle decompression performed in an adult?",
      "single",
      [
        [
          "5ics",
          "Fourth or fifth intercostal space in the mid-axillary line (or second space mid-clavicular)",
          true,
        ],
        ["8ics", "Eighth intercostal space, posterior", false],
        ["subxiphoid", "Subxiphoid", false],
      ],
      "Current trauma guidance favours the 4th–5th intercostal space in the mid-axillary line in adults because the chest wall is thinner there.",
      { focus: "management" },
    ),
    question(
      "ptx_recurrence",
      "When is surgery (for example VATS pleurodesis) usually offered?",
      "single",
      [
        ["recurrence", "After a second pneumothorax, or a persistent air leak", true],
        ["first", "After every first episode", false],
        ["never", "Never in young patients", false],
      ],
      "Surgery is offered for recurrence, persistent air leak, bilateral pneumothorax or high-risk occupations.",
      { focus: "management" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Visible right visceral pleural edge with absent peripheral lung markings",
      "Right lung collapsed towards the hilum",
      "Trachea and mediastinum central",
      "RR 26, SpO₂ 92% on air",
    ],
    diagnosis: "Large right primary spontaneous pneumothorax without tension",
    safetyPriorities: [
      "Do not discharge a breathless, hypoxic patient with a large pneumothorax",
      "Recognise tension clinically and decompress immediately",
    ],
  },
};
