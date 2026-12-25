import { ecgAnnotation } from "../ecg.js";
import type { MedicalCase, ResultCondition } from "../schema.js";
import { has, history, labs, labsWhen, no, report } from "./findings.js";

/*
 * Patient states the responses track:
 * - HYPOXIC: SpO₂ under 88% (no oxygen by minute 8, or sedated).
 * - RV_STRAIN: the "no oxygen" deterioration fired; clot burden and hypoxia
 *   are now straining the right ventricle (ECG, CT, troponin, JVP all show it).
 * - ON_OXYGEN: supplemental oxygen has been started.
 */
const HYPOXIC: ResultCondition = { vitals: { spo2: { below: 88 } } };
const RV_STRAIN: ResultCondition = { afterDeterioration: ["pe_no_oxygen"] };
const ON_OXYGEN: ResultCondition = { afterActions: ["give_oxygen"] };

export const theLongFlight: MedicalCase = {
  id: "a1000000-0000-4000-8000-000000000001",
  slug: "case_001",
  title: "The Long Flight",
  difficulty: 2,
  specialty: ["Emergency", "Pulmonology"],
  setting: "ER, 2:47 AM",
  intro:
    "ER, 2:47 AM. A 34-year-old woman is wheeled in by her husband. She was fine at dinner. Now she can barely finish a sentence.",
  reviewStatus: "clinician_reviewed",
  patient: {
    name: "Amara",
    age: 34,
    sex: "Female",
    avatar: {
      skinTone: "deep_brown",
      hair: "dark_braided_bun",
      outfit: "teal_blouse",
      ageCues: "young_adult",
    },
    personality: "Usually composed; frightened now, speaking quickly in short, breathless phrases.",
    chiefComplaint: "Sudden breathlessness and pleuritic chest pain after a long-haul flight.",
    presentingTags: ["Short of breath", "Chest pain", "Recent travel"],
    initialExpression: "struggling_to_breathe",
  },
  vitalsTimeline: [
    { tMinute: 0, hr: 118, bp: "108/68", rr: 26, spo2: 91, temp: 37.1 },
    { tMinute: 8, hr: 130, bp: "102/64", rr: 30, spo2: 86, temp: 37.1 },
    { tMinute: 18, hr: 142, bp: "88/54", rr: 35, spo2: 80, temp: 37.0 },
  ],
  deteriorationRules: [
    {
      id: "pe_no_oxygen",
      ifNotDoneBy: 8,
      action: "give_oxygen",
      effect: { spo2: -5, hr: 12, rr: 4, systolicBp: -6, diastolicBp: -4 },
      alertLine: "Doctor, her saturation is falling — 86% and her heart rate is climbing.",
      source: "nurse",
      triggersEvent: "hypoxemia_worsens",
      lossAtMinute: 18,
    },
    {
      id: "pe_no_monitoring",
      ifNotDoneBy: 8,
      action: "start_monitoring",
      effect: { hr: 4 },
      alertLine: "Can someone please keep the monitor on? I feel worse when I sit up.",
      source: "patient",
      triggersEvent: "unmonitored_deterioration",
    },
  ],
  actions: [
    {
      id: "ask_onset",
      category: "ask",
      entry: "hx.presenting_illness",
      label: "Onset of symptoms",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Onset", "Sudden, soon after dinner"),
          has("Setting", "At home, at rest"),
          has("Course", "Constant, with worsening breathlessness"),
          has("Functional impact", "Cannot finish a sentence"),
        ],
        content:
          "It hit me all at once after dinner. The pain is sharp, especially when I breathe in — I feel like I'm going to die.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: {
            content:
              "All at once… after dinner. Sharp… when I breathe in. I can't — get my breath.",
          },
        },
      ],
      clueTier: "obvious",
      supports: ["pulmonary_embolism", "panic_attack"],
      against: ["pneumonia"],
      triggersEvent: "",
    },
    {
      id: "ask_travel",
      category: "ask",
      entry: "hx.travel_exposure",
      label: "Recent travel",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Recent travel", "Nine-hour flight from Nairobi, three days ago"),
          no("Sick contacts", "None known"),
          no("Food and water", "No recent illness from food or water"),
        ],
        content:
          "I just got back from Nairobi on Saturday... I took the long flight, nine hours. That was three days ago.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: { content: "Nairobi… back Saturday. Nine-hour flight… three days ago." },
        },
      ],
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack"],
      triggersEvent: "travel_risk_revealed",
      isKeyClue: true,
    },
    {
      id: "ask_medications",
      category: "ask",
      entry: "hx.drugs",
      label: "Regular medicines",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Regular medicines", "Combined contraceptive pill for two years"),
          no("Over-the-counter or herbal"),
          has("Adherence", "Takes the pill every day"),
        ],
        content: "Only my combined contraceptive pill. I've taken it for about two years.",
      },
      variants: [
        { when: HYPOXIC, result: { content: "Just… the pill. The combined one. Two years." } },
      ],
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: [],
      triggersEvent: "hormone_risk_revealed",
      isKeyClue: true,
    },
    {
      id: "ask_cough_fever",
      category: "ask",
      entry: "hx.associated_symptoms",
      label: "Cough and fever",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [has("Cough", "Small and dry, since today"), no("Fever"), no("Phlegm")],
        content: "A small dry cough today, but no fever and no phlegm.",
      },
      variants: [{ when: HYPOXIC, result: { content: "Bit of… dry cough. No fever. No phlegm." } }],
      clueTier: "obvious",
      supports: ["pulmonary_embolism"],
      against: ["pneumonia"],
      triggersEvent: "",
    },
    {
      id: "ask_leg_symptoms",
      category: "ask",
      entry: "hx.associated_symptoms",
      label: "Leg symptoms",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [has("Leg symptoms", "Left calf tight since the flight")],
        content:
          "My left calf has felt tight since the flight. I thought I'd pulled a muscle carrying my bag.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: { content: "Left calf… tight since the flight. Thought I'd… pulled it." },
        },
      ],
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack", "pneumonia"],
      triggersEvent: "calf_symptom_revealed",
      isKeyClue: true,
    },
    {
      id: "ask_anxiety_history",
      category: "ask",
      entry: "hx.mental_health",
      label: "Anxiety and panic",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Mood", "Stressed by work"),
          no("Anxiety or panic", "No previous panic attacks"),
          no("Past mental illness"),
        ],
        content:
          "Work has been stressful, but I've never had a panic attack or felt anything like this.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: { content: "Never… a panic attack. Never felt… anything like this." },
        },
      ],
      clueTier: "red_herring",
      supports: ["panic_attack"],
      against: [],
      triggersEvent: "",
    },
    history(
      "ask_chest_pain",
      "hx.pain",
      "Chest pain",
      "It's sharp, on the left. Every breath in catches.",
      [
        has("Location", "Left side of the chest"),
        has("Onset", "Sudden, with the breathlessness"),
        has("Character", "Sharp"),
        no("Radiation", "Does not spread"),
        has("Duration", "Several hours, constant"),
        has("Severity", "7 out of 10"),
        has("Aggravating factors", "Breathing in"),
        no("Relieving factors", "Nothing helps"),
      ],
      { supports: ["pulmonary_embolism"] },
    ),
    history(
      "ask_bleeding_collapse",
      "hx.associated_symptoms",
      "Coughing blood, fainting and palpitations",
      "No blood. I haven't passed out, but my heart is racing.",
      [
        no("Coughing up blood"),
        no("Fainting"),
        has("Palpitations", "Heart racing since the start"),
      ],
    ),
    history("ask_medical_history", "hx.medical", "Medical history", "I've always been healthy.", [
      no("Long-term conditions"),
      no("Previous similar episodes"),
      no("Previous blood clots"),
      no("Hospital admissions"),
    ]),
    history("ask_surgical_history", "hx.surgical", "Surgical history", "Never had an operation.", [
      no("Operations"),
      no("Recent plaster cast or bed rest"),
    ]),
    history("ask_allergies", "hx.allergies", "Allergies", "None that I know of.", [
      no("Drug allergies", "None known"),
      no("Other allergies", "None known"),
    ]),
    history(
      "ask_family_history",
      "hx.family",
      "Family history",
      "My mother has high blood pressure. That's all I know of.",
      [
        has("Conditions in relatives", "Mother has high blood pressure"),
        no("Blood clots in relatives", "None known"),
        no("Sudden or early deaths", "None known"),
      ],
    ),
    history(
      "ask_social_history",
      "hx.social",
      "Social history",
      "I don't smoke. A glass of wine now and then. I live with my husband.",
      [
        no("Smoking", "Never smoked"),
        has("Alcohol", "Occasional"),
        no("Recreational drugs"),
        has("Home and support", "Lives with her husband"),
      ],
    ),
    history(
      "ask_occupation",
      "hx.occupational",
      "Occupation",
      "I work in an office. I sit most of the day.",
      [has("Occupation", "Office work, mostly sitting"), no("Workplace exposures", "None known")],
    ),
    history("ask_function", "hx.functional", "Usual function", "I do everything for myself.", [
      has("Usual mobility", "Independent"),
      has("Daily activities", "Independent"),
      no("Recent falls"),
    ]),
    history(
      "ask_periods",
      "hx.menstrual",
      "Menstrual history",
      "My last bleed was two weeks ago, regular as always on the pill.",
      [
        has("Last menstrual period", "Two weeks ago"),
        has("Cycle", "Regular on the pill"),
        no("Abnormal bleeding"),
      ],
    ),
    history("ask_pregnancies", "hx.obstetric", "Obstetric history", "I've never been pregnant.", [
      no("Pregnancies"),
    ]),
    history(
      "ask_contraception",
      "hx.sexual",
      "Contraception",
      "Just my husband. I'm on the combined pill.",
      [
        has("Partners", "Husband"),
        has("Contraception", "Combined contraceptive pill for two years"),
        no("Sexually transmitted infections", "None known"),
      ],
      { clueTier: "buried", supports: ["pulmonary_embolism"] },
    ),
    history(
      "ask_systems_review",
      "hx.systems_review",
      "Review of systems",
      "Apart from my chest and the breathing, nothing else has changed.",
      [
        no("General", "No fever, sweats or weight loss"),
        has("Cardiovascular", "Heart racing since the pain began"),
        has("Respiratory", "Breathless, with a dry cough"),
        no("Gastrointestinal", "No symptoms"),
        no("Genitourinary", "No symptoms"),
        no("Neurological", "No weakness or loss of speech"),
      ],
    ),
    {
      id: "check_vitals",
      category: "examine",
      entry: "ex.general.vitals",
      label: "Vital signs",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}% on room air, temperature {temp}°C. She is anxious and speaking in short phrases.",
      },
      variants: [
        {
          when: { ...ON_OXYGEN, vitals: { spo2: { below: 92 } } },
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}% on high-flow oxygen, temperature {temp}°C. Even on oxygen she is struggling and speaks only in short phrases.",
          },
        },
        {
          when: ON_OXYGEN,
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}% on supplemental oxygen, temperature {temp}°C. Still tachycardic, but more settled and managing fuller sentences.",
          },
        },
        {
          when: { afterActions: ["give_anxiolytic"] },
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}% on room air, temperature {temp}°C. Since the sedative she is drowsy, and her breathing is shallower but no less laboured.",
          },
        },
        {
          when: HYPOXIC,
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}% on room air, temperature {temp}°C. She is tiring: bolt upright, using her accessory muscles, managing only single words.",
          },
        },
      ],
      clueTier: "obvious",
      supports: ["pulmonary_embolism", "panic_attack"],
      against: ["pneumonia"],
      triggersEvent: "",
    },
    {
      id: "examine_lungs",
      category: "examine",
      entry: "ex.respiratory.auscultation",
      label: "Breath sounds",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "Air entry is equal. The lungs are clear without focal crackles or wheeze. Deep inspiration reproduces the pain.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: {
            content:
              "Air entry is equal and the lungs are still clear — no crackles or wheeze — despite her worsening hypoxaemia. She is using accessory muscles at {rr} breaths/min, and deep inspiration reproduces the pain.",
          },
        },
      ],
      clueTier: "contradicting",
      supports: ["pulmonary_embolism"],
      against: ["pneumonia"],
      triggersEvent: "",
    },
    {
      id: "examine_legs",
      category: "examine",
      entry: "ex.vascular.calves",
      label: "Calves",
      timeCostMin: 2,
      moneyCost: 0,
      riskNote: "Do not vigorously massage a limb when DVT is suspected.",
      result: {
        type: "text",
        content:
          "The left calf is subtly fuller than the right and tender along the deep venous system. No cellulitis or injury is visible.",
      },
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack", "pneumonia"],
      triggersEvent: "dvt_signs_found",
      isKeyClue: true,
    },
    {
      id: "examine_heart",
      category: "examine",
      entry: "ex.cardiovascular.auscultation",
      label: "Heart sounds",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content: "Regular tachycardia at {hr} bpm. Heart sounds are normal with no murmur.",
      },
      variants: [
        {
          when: RV_STRAIN,
          result: {
            content: "Regular tachycardia at {hr} bpm with a loud P2 over the pulmonary area.",
          },
        },
      ],
      clueTier: "none",
      supports: ["pulmonary_embolism"],
      against: [],
      triggersEvent: "",
    },
    report(
      "examine_jvp",
      "ex.cardiovascular.jvp",
      "Jugular venous pressure",
      "The JVP is not raised.",
      {
        variants: [
          {
            when: RV_STRAIN,
            result: { content: "The JVP is now raised to the angle of the jaw." },
          },
        ],
        supports: ["pulmonary_embolism"],
      },
    ),
    {
      id: "order_cxr",
      category: "test",
      entry: "ix.cxr",
      label: "Chest X-ray",
      timeCostMin: 4,
      moneyCost: 85,
      riskNote: "Low-dose ionising radiation.",
      result: {
        type: "image",
        content:
          "The frontal chest radiograph is essentially normal: no focal consolidation, effusion, or pneumothorax. The lungs look far better than her oxygen saturation would suggest.",
        assetId: "pe_cxr_normal",
        annotation: {
          xPercent: 50,
          yPercent: 48,
          radiusPercent: 42,
          label: "No focal air-space opacity",
        },
      },
      clueTier: "contradicting",
      supports: ["pulmonary_embolism", "panic_attack"],
      against: ["pneumonia"],
      triggersEvent: "normal_cxr_found",
      isKeyClue: true,
    },
    {
      id: "order_ecg",
      category: "test",
      entry: "ix.ecg",
      label: "12-lead ECG",
      timeCostMin: 3,
      moneyCost: 45,
      riskNote: "",
      result: {
        type: "ecg",
        content:
          "{rhythm} at {hr} bpm. Subtle T-wave inversion in V1 only; no ST elevation. The tracing is otherwise non-specific.",
        ecg: { preset: "pe_early" },
        annotation: ecgAnnotation(
          ["rhythm"],
          14,
          "Regular narrow-complex tachycardia; no ST elevation",
        ),
      },
      variants: [
        {
          when: RV_STRAIN,
          result: {
            content:
              "{rhythm} at {hr} bpm with a new S1Q3T3 pattern, incomplete right bundle branch block and T-wave inversion in V1–V4: acute right ventricular strain. No ST elevation.",
            ecg: { preset: "pe_rv_strain" },
            annotation: ecgAnnotation(
              ["V1", "V2", "V3"],
              19,
              "T-wave inversion V1–V3 (right ventricular strain)",
            ),
          },
        },
      ],
      clueTier: "obvious",
      supports: ["pulmonary_embolism", "panic_attack"],
      against: [],
      triggersEvent: "",
    },
    labs(
      "order_bloods",
      "ix.d_dimer",
      "D-dimer",
      "The D-dimer is markedly elevated.",
      [["D-dimer", "3,480 ng/mL FEU", "<500", "high"]],
      {
        variants: [
          labsWhen(RV_STRAIN, "The D-dimer is markedly elevated.", [
            ["D-dimer", "3,620 ng/mL FEU", "<500", "high"],
          ]),
        ],
        clueTier: "contradicting",
        supports: ["pulmonary_embolism"],
        against: ["panic_attack", "pneumonia"],
        triggersEvent: "d_dimer_positive",
        isKeyClue: true,
      },
    ),
    labs(
      "order_troponin",
      "ix.troponin",
      "Troponin",
      "Troponin is mildly raised.",
      [["High-sensitivity troponin", "28 ng/L", "<14", "high"]],
      {
        variants: [
          labsWhen(
            RV_STRAIN,
            "Troponin has risen further, in keeping with right ventricular strain.",
            [["High-sensitivity troponin", "64 ng/L", "<14", "high"]],
          ),
        ],
        clueTier: "obvious",
        supports: ["pulmonary_embolism", "acute_coronary_syndrome"],
        against: ["panic_attack"],
      },
    ),
    labs(
      "order_fbc",
      "ix.fbc",
      "Full blood count",
      "The white cell count is normal.",
      [
        ["Haemoglobin", "12.9 g/dL", "12.0–15.5", "normal"],
        ["WBC", "8.2 ×10⁹/L", "4.0–11.0", "normal"],
        ["Platelets", "268 ×10⁹/L", "150–400", "normal"],
      ],
      {
        variants: [
          labsWhen(RV_STRAIN, "The white cell count is normal.", [
            ["Haemoglobin", "12.9 g/dL", "12.0–15.5", "normal"],
            ["WBC", "8.6 ×10⁹/L", "4.0–11.0", "normal"],
            ["Platelets", "268 ×10⁹/L", "150–400", "normal"],
          ]),
        ],
        against: ["pneumonia"],
      },
    ),
    labs(
      "order_crp",
      "ix.crp",
      "C-reactive protein",
      "CRP is normal.",
      [["CRP", "3 mg/L", "<5", "normal"]],
      { clueTier: "contradicting", against: ["pneumonia"] },
    ),
    {
      id: "order_abg",
      category: "test",
      entry: "ix.abg",
      label: "Arterial blood gas",
      timeCostMin: 4,
      moneyCost: 70,
      riskNote: "Painful arterial puncture.",
      result: {
        type: "lab_table",
        content: "On room air: hypoxaemia with respiratory alkalosis.",
        labs: [
          { test: "pH", result: "7.48", reference: "7.35–7.45", flag: "high" },
          { test: "PaO₂", result: "7.4 kPa", reference: "10.7–13.3", flag: "low" },
          { test: "PaCO₂", result: "3.7 kPa", reference: "4.7–6.0", flag: "low" },
          { test: "Lactate", result: "1.6 mmol/L", reference: "0.5–2.2", flag: "normal" },
        ],
      },
      variants: [
        {
          when: { afterActions: ["give_anxiolytic"], notAfterActions: ["give_oxygen"] },
          result: {
            content:
              "On room air after sedation: worse hypoxaemia, and the PaCO₂ has crept back to normal as she tires — falsely reassuring evidence of hypoventilation.",
            labs: [
              { test: "pH", result: "7.40", reference: "7.35–7.45", flag: "normal" },
              { test: "PaO₂", result: "6.6 kPa", reference: "10.7–13.3", flag: "low" },
              { test: "PaCO₂", result: "5.0 kPa", reference: "4.7–6.0", flag: "normal" },
              { test: "Lactate", result: "2.1 mmol/L", reference: "0.5–2.2", flag: "normal" },
            ],
          },
        },
        {
          when: { ...ON_OXYGEN, vitals: { spo2: { below: 92 } } },
          result: {
            content:
              "On supplemental oxygen: still hypoxaemic, with respiratory alkalosis and a rising lactate.",
            labs: [
              { test: "pH", result: "7.48", reference: "7.35–7.45", flag: "high" },
              { test: "PaO₂", result: "8.4 kPa", reference: "10.7–13.3", flag: "low" },
              { test: "PaCO₂", result: "3.5 kPa", reference: "4.7–6.0", flag: "low" },
              { test: "Lactate", result: "2.6 mmol/L", reference: "0.5–2.2", flag: "high" },
            ],
          },
        },
        {
          when: ON_OXYGEN,
          result: {
            content:
              "On supplemental oxygen: oxygenation has improved, but the PaO₂ is far lower than the inspired oxygen should achieve (wide A–a gradient). Respiratory alkalosis persists.",
            labs: [
              { test: "pH", result: "7.47", reference: "7.35–7.45", flag: "high" },
              { test: "PaO₂", result: "11.2 kPa", reference: "10.7–13.3", flag: "normal" },
              { test: "PaCO₂", result: "3.8 kPa", reference: "4.7–6.0", flag: "low" },
              { test: "Lactate", result: "1.4 mmol/L", reference: "0.5–2.2", flag: "normal" },
            ],
          },
        },
        {
          when: HYPOXIC,
          result: {
            content:
              "On room air: severe hypoxaemia with respiratory alkalosis; lactate is rising.",
            labs: [
              { test: "pH", result: "7.50", reference: "7.35–7.45", flag: "high" },
              { test: "PaO₂", result: "6.3 kPa", reference: "10.7–13.3", flag: "critical" },
              { test: "PaCO₂", result: "3.3 kPa", reference: "4.7–6.0", flag: "low" },
              { test: "Lactate", result: "2.8 mmol/L", reference: "0.5–2.2", flag: "high" },
            ],
          },
        },
      ],
      clueTier: "obvious",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack"],
      triggersEvent: "hypoxemia_confirmed",
    },
    {
      id: "order_doppler",
      category: "test",
      entry: "ix.us_doppler_leg",
      label: "Leg vein Doppler ultrasound",
      timeCostMin: 12,
      moneyCost: 180,
      riskNote: "No ionising radiation.",
      result: {
        type: "text",
        content:
          "The left popliteal vein is non-compressible with visible thrombus, confirming a proximal DVT.",
      },
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack", "pneumonia"],
      triggersEvent: "dvt_confirmed",
      isKeyClue: true,
    },
    {
      id: "order_ctpa",
      category: "test",
      entry: "ix.ctpa",
      label: "CT pulmonary angiogram",
      timeCostMin: 18,
      moneyCost: 420,
      riskNote: "Ionising radiation and iodinated contrast exposure.",
      result: {
        type: "image",
        content:
          "A central filling defect straddles the main pulmonary artery bifurcation, with emboli extending into both pulmonary arteries. The right ventricle is at the upper limit of normal size (RV:LV ratio 1.0).",
        assetId: "pe_ctpa_filling_defect",
        annotation: {
          xPercent: 51,
          yPercent: 48,
          radiusPercent: 12,
          label: "Pulmonary arterial filling defect",
        },
      },
      variants: [
        {
          when: RV_STRAIN,
          result: {
            content:
              "A central filling defect straddles the main pulmonary artery bifurcation, with emboli extending into both pulmonary arteries. The right ventricle is dilated (RV:LV ratio 1.4) with the septum bowing toward the left ventricle — CT signs of right heart strain.",
          },
        },
      ],
      clueTier: "buried",
      supports: ["pulmonary_embolism"],
      against: ["panic_attack", "pneumonia"],
      triggersEvent: "pe_confirmed",
      isKeyClue: true,
    },
    report(
      "order_vq",
      "ix.vq",
      "Ventilation–perfusion scan",
      "Several large perfusion defects in both lungs with normal ventilation: high probability of pulmonary embolism.",
      {
        clueTier: "buried",
        supports: ["pulmonary_embolism"],
        against: ["panic_attack", "pneumonia"],
      },
    ),
    {
      id: "order_abdominal_ultrasound",
      category: "test",
      entry: "ix.us_abdomen",
      label: "Abdominal ultrasound",
      timeCostMin: 15,
      moneyCost: 160,
      riskNote: "No direct harm, but delays definitive imaging.",
      result: {
        type: "text",
        content: "Normal liver, gallbladder, kidneys, and visualised abdominal aorta.",
      },
      clueTier: "red_herring",
      supports: [],
      against: [],
      triggersEvent: "",
      isUnnecessary: true,
    },
    {
      id: "give_oxygen",
      category: "treat",
      group: "Resuscitation & stabilisation",
      label: "Give supplemental oxygen",
      timeCostMin: 1,
      moneyCost: 15,
      riskNote: "Titrate to the patient's oxygen target.",
      result: {
        type: "text",
        content:
          "Oxygen is applied via a non-rebreather mask. Her saturation rises to {spo2}% and she can speak more comfortably.",
      },
      variants: [
        {
          when: HYPOXIC,
          result: {
            content:
              "Oxygen is applied via a non-rebreather mask. Her saturation climbs only to {spo2}%: better, but she is still hypoxaemic until the cause is treated.",
          },
        },
      ],
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "oxygen_started",
      vitalsEffect: { spo2: 4, rr: -2 },
    },
    {
      id: "gain_iv_access",
      category: "treat",
      group: "Resuscitation & stabilisation",
      label: "Gain IV access",
      timeCostMin: 2,
      moneyCost: 20,
      riskNote: "Minor cannulation risks.",
      result: {
        type: "text",
        content: "Two peripheral IV cannulas are placed and baseline blood samples are drawn.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "iv_access_ready",
    },
    {
      id: "start_monitoring",
      category: "treat",
      group: "Resuscitation & stabilisation",
      label: "Start continuous monitoring",
      timeCostMin: 1,
      moneyCost: 10,
      riskNote: "",
      result: {
        type: "text",
        content:
          "Continuous ECG, blood pressure and pulse oximetry are started. The monitor shows {rhythm} at {hr} bpm, BP {bp}, SpO₂ {spo2}%.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "monitoring_started",
    },
    {
      id: "start_anticoagulation",
      category: "treat",
      group: "Medications",
      label: "Start therapeutic anticoagulation",
      timeCostMin: 2,
      moneyCost: 95,
      riskNote: "Bleeding risk; check contraindications and diagnostic probability.",
      result: {
        type: "text",
        content:
          "Therapeutic anticoagulation is started after bleeding contraindications are checked.",
      },
      clueTier: "none",
      supports: ["pulmonary_embolism"],
      against: [],
      triggersEvent: "anticoagulation_started",
      vitalsEffect: { hr: -4 },
      penalizeWhenUnsafe: true,
      safeWhen: {
        anyActionIds: ["order_ctpa", "order_doppler", "order_vq"],
        supportingActionThreshold: {
          actionIds: ["ask_travel", "ask_medications", "ask_leg_symptoms", "examine_legs"],
          minimumCompleted: 3,
        },
        explanation:
          "Anticoagulation is appropriate after confirmation or when clinical probability is high and bleeding risk is acceptable.",
      },
    },
    {
      id: "give_thrombolysis",
      category: "treat",
      group: "Medications",
      label: "Give systemic thrombolysis",
      timeCostMin: 3,
      moneyCost: 680,
      riskNote:
        "Major and intracranial bleeding risk; reserved for haemodynamic instability in PE.",
      result: {
        type: "text",
        content:
          "Thrombolysis is given although her blood pressure is holding at {bp}. Without shock, it exposes Amara to major and intracranial bleeding risk for no survival benefit.",
      },
      variants: [
        {
          when: { afterActions: ["start_anticoagulation"] },
          result: {
            content:
              "Thrombolysis is given on top of therapeutic anticoagulation, although her blood pressure is holding at {bp}. Without shock, the combination adds major and intracranial bleeding risk for no survival benefit.",
          },
        },
      ],
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "unnecessary_thrombolysis",
      harmful: true,
    },
    {
      id: "give_antibiotics",
      category: "treat",
      group: "Medications",
      label: "Start broad-spectrum antibiotics",
      timeCostMin: 2,
      moneyCost: 75,
      riskNote: "Adverse drug effects and delay of correct treatment.",
      result: {
        type: "text",
        content:
          "Antibiotics are given, but they do not address her worsening hypoxaemia or thromboembolic disease.",
      },
      clueTier: "none",
      supports: ["pneumonia"],
      against: [],
      triggersEvent: "wrong_treatment_antibiotics",
      harmful: true,
    },
    {
      id: "give_anxiolytic",
      category: "treat",
      group: "Medications",
      label: "Reassure and give an anxiolytic",
      timeCostMin: 2,
      moneyCost: 25,
      riskNote: "Sedation can mask deterioration and depress respiration.",
      result: {
        type: "text",
        content:
          "She becomes drowsier while remaining hypoxaemic. The monitor flashes red as her saturation falls to {spo2}%.",
      },
      variants: [
        {
          when: ON_OXYGEN,
          result: {
            content:
              "She becomes drowsy and her breathing turns shallow. Even on oxygen, her saturation drifts down to {spo2}%.",
          },
        },
      ],
      clueTier: "none",
      supports: ["panic_attack"],
      against: [],
      triggersEvent: "sedation_worsens_hypoxemia",
      harmful: true,
      vitalsEffect: { spo2: -3, rr: -3 },
    },
    {
      id: "discharge_anxiety",
      category: "treat",
      group: "Disposition",
      label: "Discharge with presumed anxiety",
      timeCostMin: 2,
      moneyCost: 0,
      riskNote: "Catastrophic risk from untreated pulmonary embolism.",
      result: {
        type: "text",
        content: "Shortly after leaving, Amara collapses from untreated pulmonary embolism.",
      },
      clueTier: "none",
      supports: ["panic_attack"],
      against: [],
      triggersEvent: "patient_lost_after_discharge",
      harmful: true,
      immediateFailure: true,
    },
  ],
  clinicalProfile: {
    conditions: [
      { id: "pulmonary_embolism" },
      { id: "deep_vein_thrombosis" },
      { id: "right_heart_strain", when: RV_STRAIN },
    ],
  },
  differential: [
    { id: "pulmonary_embolism", label: "Pulmonary embolism", isCorrect: true, isTempting: false },
    { id: "panic_attack", label: "Anxiety / panic attack", isCorrect: false, isTempting: true },
    { id: "pneumonia", label: "Community-acquired pneumonia", isCorrect: false, isTempting: false },
    { id: "pneumothorax", label: "Spontaneous pneumothorax", isCorrect: false, isTempting: false },
    {
      id: "acute_coronary_syndrome",
      label: "Acute coronary syndrome",
      isCorrect: false,
      isTempting: false,
    },
  ],
  hints: [
    {
      tier: 1,
      cost: 0,
      text: "Her fear is real, but it may be a response to physiology. Start with immediate threats and her recent days.",
    },
    {
      tier: 2,
      cost: 5,
      text: "What would you want to know about travel, immobility, hormones, and one-sided leg symptoms?",
    },
    {
      tier: 3,
      cost: 10,
      text: "Prioritise a venous thromboembolic cause over infection or primary anxiety, then confirm it safely.",
    },
  ],
  solution: {
    diagnosis: "Acute pulmonary embolism with a left lower-limb DVT",
    diagnosisId: "pulmonary_embolism",
    keyTreatment: ["give_oxygen", "start_monitoring", "gain_iv_access", "start_anticoagulation"],
    teachingPoints: [
      "Use clinical probability tools such as the Wells score to decide when D-dimer or definitive imaging is appropriate.",
      "A normal chest X-ray does not rule out pulmonary embolism; it can make pneumonia and pneumothorax less likely.",
      "In unexplained dyspnoea, ask about travel, immobility, hormones, and calf symptoms; anxiety is a diagnosis of exclusion.",
    ],
    whyNotTempting:
      "Panic can explain fear, tachycardia, and rapid breathing, but not objective hypoxaemia, unilateral calf findings, thrombotic risk factors, or a markedly elevated D-dimer. Anxiety here is a consequence, not the cause.",
    harmfulActionDebrief: {
      give_thrombolysis:
        "She was not haemodynamically unstable, so systemic thrombolysis added serious bleeding risk without a clear indication.",
      give_antibiotics:
        "No fever, normal inflammatory markers, clear lungs, and a normal radiograph made pneumonia unlikely.",
      give_anxiolytic:
        "Sedation masked respiratory deterioration and risked worsening hypoventilation in an already hypoxaemic patient.",
      discharge_anxiety:
        "Discharging persistent hypoxaemia and tachycardia as anxiety left a life-threatening PE untreated.",
    },
  },
  scoring: {
    base: 100,
    perMinutePenaltyAfter: 20,
    perMinutePenalty: -1,
    perUnnecessaryTest: -3,
    perHarmfulAction: -15,
    bonusKeyClueFoundEarly: 10,
    earlyClueCutoffMinute: 8,
    incorrectDiagnosisPenalty: -40,
    perMissedKeyTreatment: -5,
  },
  assets: [
    {
      id: "pe_cxr_normal",
      filename: "normal-pa-chest-radiograph.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Normal_posteroanterior_(PA)_chest_radiograph_(X-ray).jpg",
      author: "Mikael Häggström",
      license: "CC0 1.0 Universal",
      requiredAttributionText:
        "Normal posteroanterior chest radiograph by Mikael Häggström, via Wikimedia Commons (CC0 1.0).",
      altText:
        "Normal posteroanterior chest radiograph showing clear lungs without focal air-space opacity.",
      isPlaceholder: false,
    },
    {
      id: "pe_ctpa_filling_defect",
      filename: "saddle-pe-ctpa.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:SADDLE_PE.JPG",
      author: "Glitzy queen00",
      license: "Public domain",
      requiredAttributionText:
        "Saddle pulmonary embolus CTPA by Glitzy queen00, via Wikimedia Commons (public domain).",
      altText:
        "Axial CT pulmonary angiogram showing a saddle embolus across the main pulmonary artery bifurcation.",
      isPlaceholder: false,
    },
  ],
  mockComparisonPercent: 68,
};
