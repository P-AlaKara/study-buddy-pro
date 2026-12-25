import type { MedicalCase, ResultCondition } from "../schema.js";
import { has, history, labs, labsWhen, no, report } from "./findings.js";

/*
 * Patient states the responses track:
 * - DRY: no IV fluids by minute 10; he is sliding into hypovolaemic shock
 *   (tachycardia, falling pressure, deeper breathing, drowsier).
 * - ACIDOTIC: fluids are running but there is still no insulin by minute 25;
 *   ketone production continues and the acidosis deepens.
 * - RESUSCITATED: IV fluids have been started.
 * - ON_INSULIN: the fixed-rate insulin infusion is running.
 */
const DRY: ResultCondition = { afterDeterioration: ["dka_no_fluids"] };
const ACIDOTIC: ResultCondition = { afterDeterioration: ["dka_no_insulin"] };
const RESUSCITATED: ResultCondition = { afterActions: ["start_iv_fluids"] };
const ON_INSULIN: ResultCondition = { afterActions: ["start_insulin_infusion"] };

export const theSweetBreath: MedicalCase = {
  id: "a1000000-0000-4000-8000-000000000003",
  slug: "case_003",
  title: "The Sweet Breath",
  difficulty: 2,
  specialty: ["Emergency", "Endocrinology", "Internal Medicine"],
  setting: "ER, 11:20 PM",
  intro:
    "ER, 11:20 PM. A 19-year-old student is brought in by his roommate after a day of vomiting and stomach cramps. He is drowsy, breathing deep and fast, and asking for water.",
  reviewStatus: "needs_clinician_review",
  patient: {
    name: "Jean-Paul",
    age: 19,
    sex: "Male",
    avatar: {
      skinTone: "deep_brown",
      hair: "short_black",
      outfit: "grey_hoodie",
      ageCues: "young_adult",
    },
    personality:
      "Polite and a little embarrassed; answers slowly, drifting off mid-sentence, and keeps asking for a drink.",
    chiefComplaint: "Vomiting, abdominal cramps and drowsiness for a day.",
    presentingTags: ["Vomiting", "Abdominal pain", "Drowsy", "Very thirsty"],
    initialExpression: "drowsy",
  },
  vitalsTimeline: [
    { tMinute: 0, hr: 118, bp: "104/66", rr: 28, spo2: 98, temp: 37.2 },
    { tMinute: 10, hr: 134, bp: "88/56", rr: 32, spo2: 98, temp: 37.1 },
    { tMinute: 30, hr: 148, bp: "72/44", rr: 36, spo2: 96, temp: 36.8 },
  ],
  deteriorationRules: [
    {
      id: "dka_no_fluids",
      ifNotDoneBy: 10,
      action: "start_iv_fluids",
      effect: { hr: 16, systolicBp: -16, diastolicBp: -10, rr: 4 },
      alertLine:
        "Doctor, his pressure is down to 88 and he's hard to rouse — he still hasn't had any fluid.",
      source: "nurse",
      triggersEvent: "hypovolaemia_worsens",
      lossAtMinute: 30,
    },
    {
      id: "dka_no_insulin",
      ifNotDoneBy: 25,
      action: "start_insulin_infusion",
      effect: { hr: 8, rr: 4, spo2: -1 },
      alertLine:
        "He's breathing even deeper now and the ketones on the meter just read 'HI'. Are we starting insulin?",
      source: "nurse",
      triggersEvent: "ketoacidosis_deepens",
      lossAtMinute: 45,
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
          has("Onset", "Yesterday, with stomach cramps"),
          has("Setting", "At his student residence"),
          has("Course", "Repeated vomiting since, now drowsy"),
          has("Functional impact", "Needed his roommate to bring him in"),
        ],
        content:
          "It started yesterday… cramps all over my stomach, then I couldn't stop vomiting. I thought it was something I ate.",
      },
      variants: [
        {
          when: DRY,
          result: { content: "Yesterday… cramps, then vomiting. So thirsty. Can I have water?" },
        },
      ],
      clueTier: "obvious",
      supports: ["gastroenteritis", "diabetic_ketoacidosis"],
      against: [],
      triggersEvent: "",
    },
    {
      id: "ask_thirst_urination",
      category: "ask",
      entry: "hx.associated_symptoms",
      label: "Thirst and passing urine",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Thirst", "Drinking litres a day for two weeks"),
          has("Passing urine", "Four or five times a night"),
        ],
        content:
          "For two weeks I've been drinking litres of water and still thirsty. I'm up four or five times a night to pee — I thought it was the heat.",
      },
      variants: [
        {
          when: DRY,
          result: {
            content: "Weeks… drinking all the time… peeing all night. Still thirsty. Please.",
          },
        },
      ],
      clueTier: "buried",
      supports: ["diabetic_ketoacidosis", "hyperosmolar_hyperglycaemic_state"],
      against: ["gastroenteritis", "appendicitis"],
      triggersEvent: "osmotic_symptoms_revealed",
      isKeyClue: true,
    },
    {
      id: "ask_weight_loss",
      category: "ask",
      entry: "hx.nutrition",
      label: "Weight and energy",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Weight change", "About 5 kg lost since the start of term"),
          has("Energy", "Exhausted, falling asleep in lectures"),
          has("Appetite", "Normal until yesterday"),
        ],
        content:
          "My trousers have gone loose — maybe five kilos since the start of term. I've been exhausted, falling asleep in lectures.",
      },
      variants: [
        {
          when: DRY,
          result: { content: "Lost weight… trousers loose. So tired… all term." },
        },
      ],
      clueTier: "buried",
      supports: ["diabetic_ketoacidosis"],
      against: ["gastroenteritis", "appendicitis"],
      triggersEvent: "weight_loss_revealed",
      isKeyClue: true,
    },
    {
      id: "ask_sick_contacts",
      category: "ask",
      entry: "hx.travel_exposure",
      label: "Food and sick contacts",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          no("Recent travel"),
          has("Sick contacts", "Roommate had a stomach bug last week"),
          has("Food and water", "Street brochettes two nights ago"),
        ],
        content:
          "We had street brochettes two nights ago, and my roommate had a stomach bug last week. That's why I thought it was food poisoning.",
      },
      variants: [
        {
          when: DRY,
          result: { content: "Brochettes… two nights ago. Roommate had a bug… last week." },
        },
      ],
      clueTier: "red_herring",
      supports: ["gastroenteritis"],
      against: [],
      triggersEvent: "",
    },
    {
      id: "ask_medical_history",
      category: "ask",
      entry: "hx.family",
      label: "Family history",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          has("Conditions in relatives", "Aunt has diabetes and injects insulin"),
          no("Sudden or early deaths", "None known"),
        ],
        content: "My aunt has 'sugar diabetes' — she injects insulin every day.",
      },
      variants: [
        {
          when: DRY,
          result: { content: "My aunt… has sugar. She injects." },
        },
      ],
      clueTier: "buried",
      supports: ["diabetic_ketoacidosis"],
      against: [],
      triggersEvent: "family_history_revealed",
    },
    {
      id: "ask_alcohol_drugs",
      category: "ask",
      entry: "hx.social",
      label: "Alcohol and drugs",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "patient_reply",
        findings: [
          no("Smoking", "Never smoked"),
          has("Alcohol", "An occasional beer at the weekend"),
          no("Recreational drugs"),
          has("Home and support", "Shares a student room"),
        ],
        content: "A beer at the weekend sometimes. Nothing else, I promise.",
      },
      clueTier: "none",
      supports: [],
      against: ["acute_pancreatitis"],
      triggersEvent: "",
    },
    history(
      "ask_abdominal_pain",
      "hx.pain",
      "Abdominal pain",
      "Cramps… all over. Not in one place.",
      [
        has("Location", "All over the abdomen"),
        has("Onset", "Gradual, since yesterday"),
        has("Character", "Cramping"),
        no("Radiation", "Does not spread"),
        has("Duration", "About a day, on and off"),
        has("Severity", "5 out of 10"),
        has("Aggravating factors", "Vomiting"),
        no("Relieving factors", "Nothing helps"),
      ],
    ),
    history(
      "ask_vomiting_bowels",
      "hx.associated_symptoms",
      "Vomiting, bowels and fever",
      "I've lost count of the vomiting. No, no diarrhoea. I don't think I've had a fever.",
      [
        has("Vomiting", "Many times since yesterday, no blood"),
        no("Diarrhoea"),
        no("Fever", "None noticed"),
        no("Burning on passing urine"),
        no("Cough"),
      ],
      { clueTier: "contradicting", against: ["gastroenteritis"] },
    ),
    history(
      "ask_past_illness",
      "hx.medical",
      "Medical history",
      "I've never been ill, never seen a doctor for anything.",
      [
        no("Long-term conditions", "None known"),
        has("Diabetes", "Never tested"),
        no("Previous similar episodes"),
        no("Hospital admissions"),
      ],
    ),
    history("ask_surgical_history", "hx.surgical", "Surgical history", "No operations.", [
      no("Operations"),
    ]),
    history("ask_medicines", "hx.drugs", "Regular medicines", "I don't take anything.", [
      no("Regular medicines"),
      no("Steroids"),
      no("Over-the-counter or herbal"),
    ]),
    history("ask_allergies", "hx.allergies", "Allergies", "No allergies.", [
      no("Drug allergies", "None known"),
      no("Other allergies", "None known"),
    ]),
    history("ask_occupation", "hx.occupational", "Occupation", "I'm a student. First year.", [
      has("Occupation", "Student"),
      no("Workplace exposures"),
    ]),
    history(
      "ask_vaccines",
      "hx.immunisation",
      "Immunisation history",
      "My mother has the card. I had them all.",
      [has("Routine vaccines", "Completed as a child"), no("Recent vaccines")],
    ),
    history(
      "ask_mood",
      "hx.mental_health",
      "Mood",
      "I've been flat, because I'm so tired. I haven't tried to hurt myself.",
      [
        has("Mood", "Low energy this term"),
        no("Past mental illness"),
        no("Thoughts of self-harm", "None, and no overdose"),
      ],
    ),
    history(
      "ask_function",
      "hx.functional",
      "Usual function",
      "I used to play football. Not lately.",
      [
        has("Usual mobility", "Independent"),
        has("Daily activities", "Has stopped playing football this term"),
        no("Recent falls"),
      ],
    ),
    history(
      "ask_systems_review",
      "hx.systems_review",
      "Review of systems",
      "Just… the vomiting. And I can't stop breathing hard.",
      [
        no("Cardiovascular", "No chest pain or palpitations"),
        has("Respiratory", "Breathing hard, no cough"),
        has("Gastrointestinal", "Cramps and vomiting, no diarrhoea"),
        no("Neurological", "No headache or weakness"),
        no("Musculoskeletal and skin", "No rash or wounds"),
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
          "HR {hr}, BP {bp}, RR {rr} with deep, sighing breaths, SpO₂ {spo2}% on room air, temperature {temp}°C. He is drowsy but rousable to voice.",
      },
      variants: [
        {
          when: DRY,
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}%, temperature {temp}°C. He is now difficult to rouse, with cold mottled hands and a thready pulse — hypovolaemic shock.",
          },
        },
        {
          when: { afterActions: ["start_iv_fluids", "start_insulin_infusion"] },
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}%, temperature {temp}°C. With fluids and insulin running his breathing is slowing and he is more awake, asking what happened.",
          },
        },
        {
          when: RESUSCITATED,
          result: {
            content:
              "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}%, temperature {temp}°C. The fluid bolus has lifted his pressure, but the deep sighing breathing continues.",
          },
        },
      ],
      clueTier: "obvious",
      supports: ["diabetic_ketoacidosis", "gastroenteritis"],
      against: [],
      triggersEvent: "",
    },
    {
      id: "examine_breathing",
      category: "examine",
      entry: "ex.respiratory.inspection",
      label: "Breathing pattern",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "Deep, regular, sighing respirations at {rr} breaths per minute (Kussmaul breathing) with clear lungs. His breath has a sweet, pear-drop smell.",
      },
      variants: [
        {
          when: ACIDOTIC,
          result: {
            content:
              "The Kussmaul breathing is deeper still at {rr} breaths per minute and he is tiring with the effort. The pear-drop smell fills the cubicle.",
          },
        },
      ],
      clueTier: "buried",
      supports: ["diabetic_ketoacidosis"],
      against: ["gastroenteritis", "appendicitis", "hyperosmolar_hyperglycaemic_state"],
      triggersEvent: "kussmaul_breathing_found",
      isKeyClue: true,
    },
    {
      id: "examine_hydration",
      category: "examine",
      entry: "ex.general.hydration",
      label: "Hydration status",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "Dry, cracked lips and a dry tongue; reduced skin turgor; sunken eyes. Capillary refill is 3 seconds. He is profoundly dehydrated.",
      },
      variants: [
        {
          when: RESUSCITATED,
          result: {
            content:
              "Mucous membranes are still dry but capillary refill is back under 2 seconds after the first litre of fluid.",
          },
        },
      ],
      clueTier: "obvious",
      supports: ["diabetic_ketoacidosis", "gastroenteritis", "hyperosmolar_hyperglycaemic_state"],
      against: [],
      triggersEvent: "",
    },
    {
      id: "examine_abdomen",
      category: "examine",
      entry: "ex.abdominal.palpation",
      label: "Abdominal palpation",
      timeCostMin: 2,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "Mild, diffuse tenderness without guarding or rebound. No tenderness at McBurney's point, bowel sounds are present and there is no organomegaly. The abdominal pain is out of proportion to any surgical sign.",
      },
      clueTier: "contradicting",
      supports: ["diabetic_ketoacidosis"],
      against: ["appendicitis", "acute_pancreatitis"],
      triggersEvent: "benign_abdomen_found",
    },
    {
      id: "examine_mental_state",
      category: "examine",
      entry: "ex.neurological.consciousness",
      label: "Conscious level",
      timeCostMin: 1,
      moneyCost: 0,
      riskNote: "",
      result: {
        type: "text",
        content:
          "GCS 14 (eyes open to voice). He is orientated but slow, with no focal neurological deficit and no neck stiffness.",
      },
      variants: [
        {
          when: DRY,
          result: {
            content:
              "GCS 12: eyes open only to voice, confused speech, localising to pain. No focal deficit, no neck stiffness.",
          },
        },
      ],
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "",
    },
    labs(
      "bedside_glucose",
      "ix.capillary_glucose",
      "Finger-prick glucose",
      "Capillary glucose is markedly raised.",
      [["Capillary glucose", "28.4 mmol/L", "4.0–7.8", "critical"]],
      {
        variants: [
          labsWhen(ON_INSULIN, "Glucose is falling on the insulin infusion.", [
            ["Capillary glucose", "19.6 mmol/L", "4.0–7.8", "high"],
          ]),
        ],
        clueTier: "buried",
        supports: ["diabetic_ketoacidosis", "hyperosmolar_hyperglycaemic_state"],
        against: ["gastroenteritis", "appendicitis"],
        triggersEvent: "hyperglycaemia_found",
        isKeyClue: true,
      },
    ),
    labs(
      "bedside_ketones",
      "ix.capillary_ketones",
      "Finger-prick ketones",
      "Blood ketones are very high.",
      [["Capillary ketones", "5.8 mmol/L", "<0.6", "critical"]],
      {
        variants: [
          labsWhen(ON_INSULIN, "Ketones are starting to clear.", [
            ["Capillary ketones", "3.9 mmol/L", "<0.6", "high"],
          ]),
        ],
        clueTier: "buried",
        supports: ["diabetic_ketoacidosis"],
        against: ["gastroenteritis", "appendicitis", "hyperosmolar_hyperglycaemic_state"],
        triggersEvent: "ketosis_found",
        isKeyClue: true,
      },
    ),
    {
      id: "order_vbg",
      category: "test",
      entry: "ix.vbg",
      label: "Venous blood gas",
      timeCostMin: 3,
      moneyCost: 40,
      riskNote: "Venepuncture.",
      result: {
        type: "lab_table",
        content:
          "Severe metabolic acidosis with a high anion gap and respiratory compensation. Potassium is high-normal despite total-body depletion.",
        labs: [
          { test: "pH", result: "7.08", reference: "7.35–7.45", flag: "critical" },
          { test: "Bicarbonate", result: "7 mmol/L", reference: "22–28", flag: "critical" },
          { test: "PvCO₂", result: "2.6 kPa", reference: "5.3–6.8", flag: "low" },
          { test: "Potassium", result: "5.4 mmol/L", reference: "3.5–5.0", flag: "high" },
          { test: "Lactate", result: "1.9 mmol/L", reference: "0.5–2.2", flag: "normal" },
        ],
      },
      variants: [
        {
          when: ACIDOTIC,
          result: {
            content:
              "The acidosis is deepening without insulin: bicarbonate is falling and potassium is climbing.",
            labs: [
              { test: "pH", result: "6.98", reference: "7.35–7.45", flag: "critical" },
              { test: "Bicarbonate", result: "4 mmol/L", reference: "22–28", flag: "critical" },
              { test: "PvCO₂", result: "2.1 kPa", reference: "5.3–6.8", flag: "low" },
              { test: "Potassium", result: "5.9 mmol/L", reference: "3.5–5.0", flag: "critical" },
              { test: "Lactate", result: "2.4 mmol/L", reference: "0.5–2.2", flag: "high" },
            ],
          },
        },
        {
          when: ON_INSULIN,
          result: {
            content:
              "The acidosis is beginning to correct on treatment. Potassium has dropped sharply now that insulin is driving it into cells.",
            labs: [
              { test: "pH", result: "7.18", reference: "7.35–7.45", flag: "critical" },
              { test: "Bicarbonate", result: "11 mmol/L", reference: "22–28", flag: "low" },
              { test: "PvCO₂", result: "3.1 kPa", reference: "5.3–6.8", flag: "low" },
              { test: "Potassium", result: "3.6 mmol/L", reference: "3.5–5.0", flag: "normal" },
              { test: "Lactate", result: "1.6 mmol/L", reference: "0.5–2.2", flag: "normal" },
            ],
          },
        },
        {
          when: DRY,
          result: {
            content:
              "Severe high anion gap metabolic acidosis; lactate is now rising with poor perfusion.",
            labs: [
              { test: "pH", result: "7.02", reference: "7.35–7.45", flag: "critical" },
              { test: "Bicarbonate", result: "5 mmol/L", reference: "22–28", flag: "critical" },
              { test: "PvCO₂", result: "2.3 kPa", reference: "5.3–6.8", flag: "low" },
              { test: "Potassium", result: "5.7 mmol/L", reference: "3.5–5.0", flag: "critical" },
              { test: "Lactate", result: "3.4 mmol/L", reference: "0.5–2.2", flag: "high" },
            ],
          },
        },
      ],
      clueTier: "contradicting",
      supports: ["diabetic_ketoacidosis"],
      against: ["gastroenteritis", "hyperosmolar_hyperglycaemic_state"],
      triggersEvent: "acidosis_confirmed",
      isKeyClue: true,
    },
    labs(
      "order_abg",
      "ix.abg",
      "Arterial blood gas",
      "Severe metabolic acidosis with respiratory compensation. Oxygenation is normal.",
      [
        ["pH", "7.10", "7.35–7.45", "critical"],
        ["PaO₂", "13.1 kPa", "10.7–13.3", "normal"],
        ["PaCO₂", "2.2 kPa", "4.7–6.0", "low"],
        ["Bicarbonate", "7 mmol/L", "22–28", "critical"],
        ["Potassium", "5.4 mmol/L", "3.5–5.0", "high"],
        ["Lactate", "1.9 mmol/L", "0.5–2.2", "normal"],
      ],
      {
        variants: [
          labsWhen(ACIDOTIC, "The acidosis is deepening without insulin.", [
            ["pH", "7.00", "7.35–7.45", "critical"],
            ["PaO₂", "12.8 kPa", "10.7–13.3", "normal"],
            ["PaCO₂", "1.8 kPa", "4.7–6.0", "low"],
            ["Bicarbonate", "4 mmol/L", "22–28", "critical"],
            ["Potassium", "5.9 mmol/L", "3.5–5.0", "critical"],
            ["Lactate", "2.4 mmol/L", "0.5–2.2", "high"],
          ]),
          labsWhen(ON_INSULIN, "The acidosis is beginning to correct on treatment.", [
            ["pH", "7.20", "7.35–7.45", "low"],
            ["PaO₂", "13.0 kPa", "10.7–13.3", "normal"],
            ["PaCO₂", "2.7 kPa", "4.7–6.0", "low"],
            ["Bicarbonate", "11 mmol/L", "22–28", "low"],
            ["Potassium", "3.6 mmol/L", "3.5–5.0", "normal"],
            ["Lactate", "1.6 mmol/L", "0.5–2.2", "normal"],
          ]),
          labsWhen(DRY, "Severe metabolic acidosis; lactate is rising with poor perfusion.", [
            ["pH", "7.04", "7.35–7.45", "critical"],
            ["PaO₂", "13.1 kPa", "10.7–13.3", "normal"],
            ["PaCO₂", "2.0 kPa", "4.7–6.0", "low"],
            ["Bicarbonate", "5 mmol/L", "22–28", "critical"],
            ["Potassium", "5.7 mmol/L", "3.5–5.0", "critical"],
            ["Lactate", "3.4 mmol/L", "0.5–2.2", "high"],
          ]),
        ],
        clueTier: "contradicting",
        supports: ["diabetic_ketoacidosis"],
        against: ["gastroenteritis", "hyperosmolar_hyperglycaemic_state"],
      },
    ),
    {
      id: "urine_dipstick",
      category: "test",
      entry: "ix.urine_dipstick",
      label: "Urine dipstick",
      timeCostMin: 2,
      moneyCost: 10,
      riskNote: "",
      result: {
        type: "lab_table",
        content: "Heavy glycosuria and ketonuria; no blood, protein, nitrites or leucocytes.",
        labs: [
          { test: "Glucose", result: "4+", reference: "Negative", flag: "high" },
          { test: "Ketones", result: "4+", reference: "Negative", flag: "high" },
          {
            test: "Leucocytes / nitrites",
            result: "Negative",
            reference: "Negative",
            flag: "normal",
          },
        ],
      },
      clueTier: "buried",
      supports: ["diabetic_ketoacidosis"],
      against: ["gastroenteritis", "hyperosmolar_hyperglycaemic_state"],
      triggersEvent: "ketonuria_found",
      isKeyClue: true,
    },
    labs(
      "order_bloods",
      "ix.ue",
      "Urea and electrolytes",
      "Pre-renal kidney injury with a borderline-high potassium.",
      [
        ["Sodium", "131 mmol/L", "135–145", "low"],
        ["Potassium", "5.4 mmol/L", "3.5–5.0", "high"],
        ["Urea", "14.2 mmol/L", "2.5–7.8", "high"],
        ["Creatinine", "138 µmol/L", "60–110", "high"],
      ],
      {
        variants: [
          labsWhen(
            ON_INSULIN,
            "Pre-renal kidney injury; potassium has fallen into the normal range on insulin and will keep falling without replacement.",
            [
              ["Sodium", "133 mmol/L", "135–145", "low"],
              ["Potassium", "3.7 mmol/L", "3.5–5.0", "normal"],
              ["Urea", "13.1 mmol/L", "2.5–7.8", "high"],
              ["Creatinine", "126 µmol/L", "60–110", "high"],
            ],
          ),
        ],
        clueTier: "obvious",
        supports: ["diabetic_ketoacidosis"],
        triggersEvent: "",
      },
    ),
    labs(
      "order_fbc",
      "ix.fbc",
      "Full blood count",
      "The white count is raised, as it often is under physical stress.",
      [
        ["Haemoglobin", "16.4 g/dL", "13.0–17.0", "normal"],
        ["WBC", "15.6 ×10⁹/L", "4.0–11.0", "high"],
        ["Platelets", "322 ×10⁹/L", "150–400", "normal"],
      ],
      {
        variants: [
          labsWhen(ON_INSULIN, "The white count is raised, as it often is under physical stress.", [
            ["Haemoglobin", "15.2 g/dL", "13.0–17.0", "normal"],
            ["WBC", "14.8 ×10⁹/L", "4.0–11.0", "high"],
            ["Platelets", "305 ×10⁹/L", "150–400", "normal"],
          ]),
        ],
        clueTier: "red_herring",
        supports: ["gastroenteritis", "appendicitis"],
      },
    ),
    labs(
      "order_crp",
      "ix.crp",
      "C-reactive protein",
      "CRP is barely raised.",
      [["CRP", "6 mg/L", "<5", "high"]],
      { against: ["appendicitis"] },
    ),
    labs(
      "order_amylase",
      "ix.amylase",
      "Amylase",
      "Amylase is normal.",
      [["Amylase", "62 U/L", "28–100", "normal"]],
      {
        variants: [
          labsWhen(ON_INSULIN, "Amylase is normal.", [["Amylase", "60 U/L", "28–100", "normal"]]),
        ],
        clueTier: "obvious",
        against: ["acute_pancreatitis"],
      },
    ),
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
          "{rhythm} at {hr} bpm. Normal intervals, no peaked T waves and no ST change — no ECG evidence of dangerous hyperkalaemia yet.",
        ecg: { preset: "sinus_normal" },
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "",
    },
    {
      id: "order_cxr",
      category: "test",
      entry: "ix.cxr",
      label: "Chest X-ray",
      timeCostMin: 4,
      moneyCost: 85,
      riskNote: "Low-dose ionising radiation; low yield without chest symptoms.",
      result: {
        type: "image",
        content:
          "Clear lungs with no consolidation, effusion or pneumothorax; normal heart size. No chest infection to explain the ketoacidosis — the precipitant is simply undiagnosed diabetes.",
        assetId: "dka_cxr_normal",
        annotation: {
          xPercent: 50,
          yPercent: 48,
          radiusPercent: 42,
          label: "Clear lungs, no consolidation",
        },
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "",
    },
    {
      id: "order_abdominal_ultrasound",
      category: "test",
      entry: "ix.us_abdomen",
      label: "Abdominal ultrasound",
      timeCostMin: 15,
      moneyCost: 160,
      riskNote: "No direct harm, but delays resuscitation.",
      result: {
        type: "image",
        content:
          "A compressible appendix of normal calibre (4 mm) with normal flow on Doppler; liver, pancreas and kidneys look normal and there is no free fluid. Fifteen minutes in radiology while he remains untreated.",
        assetId: "dka_appendix_us_normal",
        annotation: {
          xPercent: 64,
          yPercent: 58,
          radiusPercent: 20,
          label: "Normal, compressible appendix",
        },
      },
      clueTier: "red_herring",
      supports: [],
      against: ["appendicitis", "acute_pancreatitis"],
      triggersEvent: "",
      isUnnecessary: true,
    },
    {
      id: "order_ct_abdomen",
      category: "test",
      entry: "ix.ct_abdomen",
      label: "CT abdomen and pelvis",
      timeCostMin: 20,
      moneyCost: 420,
      riskNote: "Ionising radiation and contrast load in a dehydrated patient with kidney injury.",
      result: {
        type: "image",
        content:
          "Normal liver, spleen, pancreas, kidneys and bowel with no free fluid or collection — no surgical pathology. The contrast load adds to his kidney injury, and twenty minutes pass without treatment.",
        assetId: "dka_ct_abdomen_normal",
        annotation: {
          xPercent: 50,
          yPercent: 48,
          radiusPercent: 40,
          label: "Normal solid organs, no free fluid",
        },
      },
      clueTier: "none",
      supports: [],
      against: ["appendicitis", "acute_pancreatitis"],
      triggersEvent: "ct_delay",
      isUnnecessary: true,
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
          "Continuous ECG, pulse oximetry and frequent blood pressure monitoring are started. The monitor shows {rhythm} at {hr} bpm, BP {bp}, SpO₂ {spo2}%.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "monitoring_started",
    },
    {
      id: "gain_iv_access",
      category: "treat",
      group: "Resuscitation & stabilisation",
      label: "Gain two IV lines",
      timeCostMin: 2,
      moneyCost: 20,
      riskNote: "Minor cannulation risks.",
      result: {
        type: "text",
        content:
          "Two large-bore cannulas are secured despite collapsed veins; blood samples are drawn.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "iv_access_ready",
    },
    {
      id: "start_iv_fluids",
      category: "treat",
      group: "Fluids, electrolytes & blood",
      label: "Start IV fluid resuscitation",
      timeCostMin: 2,
      moneyCost: 25,
      riskNote: "Reassess after each bolus; avoid over-rapid correction in young patients.",
      result: {
        type: "text",
        content:
          "A litre of 0.9% saline runs in over the first hour. His pulse settles to {hr} and pressure improves to {bp}; he manages a few clearer words.",
      },
      variants: [
        {
          when: DRY,
          result: {
            content:
              "A rapid litre of 0.9% saline is followed by a second. The pressure recovers to {bp} and he opens his eyes to voice — but he needed this half an hour ago.",
          },
          vitalsEffect: { hr: -14, systolicBp: 14, diastolicBp: 8 },
        },
      ],
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "fluids_started",
      vitalsEffect: { hr: -12, systolicBp: 10, diastolicBp: 6 },
    },
    {
      id: "replace_potassium",
      category: "treat",
      group: "Fluids, electrolytes & blood",
      label: "Add potassium to the fluids",
      timeCostMin: 2,
      moneyCost: 15,
      riskNote: "Guide replacement by the measured potassium and ECG.",
      result: {
        type: "text",
        content:
          "Potassium chloride is added to the next bag at a rate guided by the measured level, with repeat checks planned every two hours.",
      },
      clueTier: "none",
      supports: ["diabetic_ketoacidosis"],
      against: [],
      triggersEvent: "potassium_replacement_started",
      penalizeWhenUnsafe: true,
      safeWhen: {
        anyActionIds: ["order_vbg", "order_abg", "order_bloods"],
        explanation:
          "Replace potassium only once the level is known: it is often high at first, then falls fast once insulin starts.",
      },
    },
    {
      id: "start_insulin_infusion",
      category: "treat",
      group: "Medications",
      label: "Start a fixed-rate insulin infusion",
      timeCostMin: 2,
      moneyCost: 40,
      riskNote:
        "Insulin drives potassium into cells; check the level and have fluids running first.",
      result: {
        type: "text",
        content:
          "A fixed-rate IV insulin infusion (0.1 units/kg/hour) is started with the fluids running. Hourly glucose, ketone and potassium checks are set up.",
      },
      variants: [
        {
          when: ACIDOTIC,
          result: {
            content:
              "A fixed-rate IV insulin infusion is finally started. Ketone production will now switch off, but the acidosis was allowed to deepen for too long.",
          },
        },
      ],
      clueTier: "none",
      supports: ["diabetic_ketoacidosis"],
      against: [],
      triggersEvent: "insulin_started",
      penalizeWhenUnsafe: true,
      vitalsEffect: { rr: -3, hr: -4 },
      safeWhen: {
        allActionIds: ["start_iv_fluids"],
        anyActionIds: ["order_vbg", "order_abg", "order_bloods"],
        explanation:
          "Start insulin only after fluids are running and the potassium is known. Insulin given first drops the potassium and the circulating volume together, risking arrhythmia.",
      },
    },
    {
      id: "give_antiemetic",
      category: "treat",
      group: "Medications",
      label: "Give an IV antiemetic",
      timeCostMin: 1,
      moneyCost: 12,
      riskNote: "",
      result: {
        type: "text",
        content: "IV ondansetron settles the vomiting. It does nothing for the cause.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "",
    },
    {
      id: "give_bicarbonate",
      category: "treat",
      group: "Medications",
      label: "Give IV sodium bicarbonate",
      timeCostMin: 2,
      moneyCost: 30,
      riskNote: "No proven benefit in DKA; worsens hypokalaemia and risks cerebral oedema.",
      result: {
        type: "text",
        content:
          "Bicarbonate is pushed to 'fix the pH'. His potassium drops further and the sodium load adds to the osmotic stress on his brain — with no faster recovery of the acidosis.",
      },
      clueTier: "none",
      supports: [],
      against: [],
      triggersEvent: "bicarbonate_harm",
      harmful: true,
    },
    {
      id: "give_oral_rehydration_only",
      category: "treat",
      group: "Fluids, electrolytes & blood",
      label: "Oral rehydration and observe",
      timeCostMin: 10,
      moneyCost: 5,
      riskNote: "Dangerous delay in a shocked, vomiting patient.",
      result: {
        type: "text",
        content:
          "He vomits the oral rehydration solution within minutes. Ten minutes pass without IV fluid while his pressure drifts down to {bp}.",
      },
      clueTier: "none",
      supports: ["gastroenteritis"],
      against: [],
      triggersEvent: "oral_fluids_fail",
      harmful: true,
      vitalsEffect: { systolicBp: -6, diastolicBp: -4, hr: 6 },
    },
    {
      id: "request_surgical_review",
      category: "treat",
      group: "Referral & procedures",
      label: "Refer to surgeons for a possible acute abdomen",
      timeCostMin: 10,
      moneyCost: 0,
      riskNote: "Diverts attention from the metabolic emergency.",
      result: {
        type: "text",
        content:
          "The surgical registrar examines him, finds a soft abdomen and asks whether anyone has checked a glucose. Ten minutes gone.",
      },
      clueTier: "none",
      supports: [],
      against: ["appendicitis"],
      triggersEvent: "",
      isUnnecessary: true,
    },
    {
      id: "discharge_gastroenteritis",
      category: "treat",
      group: "Disposition",
      label: "Discharge with antiemetics for gastroenteritis",
      timeCostMin: 2,
      moneyCost: 0,
      riskNote: "Catastrophic risk from untreated ketoacidosis.",
      result: {
        type: "text",
        content:
          "Jean-Paul is sent home with antiemetics. His roommate finds him unresponsive before dawn; untreated ketoacidosis has progressed to coma and cardiac arrest.",
      },
      clueTier: "none",
      supports: ["gastroenteritis"],
      against: [],
      triggersEvent: "patient_lost_after_discharge",
      harmful: true,
      immediateFailure: true,
    },
  ],
  clinicalProfile: {
    conditions: [{ id: "dehydration" }, { id: "ketoacidosis" }, { id: "type_1_diabetes" }],
  },
  differential: [
    {
      id: "diabetic_ketoacidosis",
      label: "Diabetic ketoacidosis (new type 1 diabetes)",
      isCorrect: true,
      isTempting: false,
    },
    {
      id: "gastroenteritis",
      label: "Acute gastroenteritis / food poisoning",
      isCorrect: false,
      isTempting: true,
    },
    { id: "appendicitis", label: "Acute appendicitis", isCorrect: false, isTempting: false },
    { id: "acute_pancreatitis", label: "Acute pancreatitis", isCorrect: false, isTempting: false },
    {
      id: "hyperosmolar_hyperglycaemic_state",
      label: "Hyperosmolar hyperglycaemic state",
      isCorrect: false,
      isTempting: false,
    },
  ],
  hints: [
    {
      tier: 1,
      cost: 0,
      text: "Vomiting and cramps are common; a drowsy young patient breathing like he has run a race is not. Treat the dehydration while you work out why.",
    },
    {
      tier: 2,
      cost: 5,
      text: "Ask what the last few weeks have been like — thirst, urine, weight. Then pick the cheapest, fastest bedside test in the department.",
    },
    {
      tier: 3,
      cost: 10,
      text: "This is a metabolic emergency: fluids first, know the potassium, then a fixed-rate insulin infusion. Bicarbonate is not your friend.",
    },
  ],
  solution: {
    diagnosis: "Diabetic ketoacidosis presenting as new type 1 diabetes",
    diagnosisId: "diabetic_ketoacidosis",
    keyTreatment: [
      "start_monitoring",
      "start_iv_fluids",
      "replace_potassium",
      "start_insulin_infusion",
    ],
    teachingPoints: [
      "Check a capillary glucose in every vomiting, drowsy or hyperventilating patient; DKA often presents as an 'acute abdomen' or 'gastroenteritis'.",
      "The treatment order matters: fluids first, measure potassium, then a fixed-rate insulin infusion with potassium replacement as the level falls.",
      "Kussmaul breathing, ketotic breath and a high anion gap acidosis separate DKA from the hyperosmolar state and from simple dehydration.",
    ],
    whyNotTempting:
      "Food poisoning explains a day of vomiting and cramps, but not two weeks of thirst and polyuria, weight loss, Kussmaul breathing, a glucose of 28 and a pH of 7.08. The 'gastroenteritis' was the ketoacidosis announcing itself.",
    harmfulActionDebrief: {
      give_bicarbonate:
        "Bicarbonate does not speed recovery from DKA and worsens hypokalaemia and cerebral oedema risk; it is reserved for life-threatening acidaemia under senior guidance.",
      give_oral_rehydration_only:
        "A shocked, vomiting patient cannot be rehydrated by mouth; relying on oral fluids delayed the IV resuscitation he needed immediately.",
      discharge_gastroenteritis:
        "Discharging a drowsy, tachycardic, hyperventilating patient as gastroenteritis left a fatal metabolic emergency untreated.",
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
      id: "dka_cxr_normal",
      filename: "normal-pa-chest-radiograph.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Normal_posteroanterior_(PA)_chest_radiograph_(X-ray).jpg",
      author: "Mikael Häggström",
      license: "CC0 1.0 Universal",
      requiredAttributionText:
        "Normal posteroanterior chest radiograph by Mikael Häggström, via Wikimedia Commons (CC0 1.0).",
      altText:
        "Normal posteroanterior chest radiograph with clear lungs and a normal cardiac silhouette.",
      isPlaceholder: false,
    },
    {
      id: "dka_appendix_us_normal",
      filename: "normal-appendix-ultrasound.jpg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Ultrasonography_of_a_normal_appendix.jpg",
      author: "Mikael Häggström",
      license: "CC0 1.0 Universal",
      requiredAttributionText:
        "Ultrasonography of a normal appendix by Mikael Häggström, via Wikimedia Commons (CC0 1.0); body-marker inset cropped.",
      altText:
        "Abdominal ultrasound with colour Doppler showing a thin, compressible appendix of normal width.",
      isPlaceholder: false,
    },
    {
      id: "dka_ct_abdomen_normal",
      filename: "normal-abdominal-ct-axial.jpg",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:CT_of_a_normal_abdomen_and_pelvis,_axial_plane_90.png",
      author: "Mikael Häggström, M.D.",
      license: "CC0 1.0 Universal",
      requiredAttributionText:
        "Axial contrast CT of a normal abdomen by Mikael Häggström, M.D., via Wikimedia Commons (CC0 1.0); locator panel cropped.",
      altText:
        "Axial contrast-enhanced CT of the upper abdomen showing a normal liver, spleen, pancreas and kidneys with no free fluid.",
      isPlaceholder: false,
    },
  ],
  mockComparisonPercent: 72,
};
