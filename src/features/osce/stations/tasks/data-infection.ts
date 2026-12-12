import type { OsceTaskStation } from "../../task-schema.js";
import { question } from "../authoring.js";
import { DATA_CRITERIA, DATA_SECTIONS, DR_AMBROSE_ACTOR, lab, rubricItem } from "./authoring.js";

export const NEPHRITIC_URINALYSIS_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_011",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Urinalysis: Cola-Coloured Urine in a Child",
  setting: "Paediatric ward",
  scenario: {
    specialty: "Paediatrics",
    system: "Renal",
    difficulty: "intermediate",
    summary:
      "An 8-year-old boy has dark urine and puffy eyes two weeks after a sore throat. Interpret his urinalysis and blood results and plan safe management.",
    objectives: [
      "Interpret dipstick and urine microscopy findings",
      "Distinguish nephritic from nephrotic syndrome",
      "Recognise and manage the complications of acute glomerulonephritis",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Baraka Mutai, aged 8 (25 kg), has had dark, cola-coloured urine and puffy eyes for two days and is passing less urine. He had a sore throat two weeks ago. His blood pressure is 132/88 mmHg. His urinalysis and blood results are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the urine and blood results and plan management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here's his urine and bloods. What's going on?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Urinalysis interpretation",
  materials: [
    {
      id: "urine",
      kind: "lab_table",
      title: "Urinalysis",
      rows: [
        lab("Dipstick blood", "+++", "", "Negative", "high"),
        lab("Dipstick protein", "++", "", "Negative", "high"),
        lab("Dipstick leucocytes", "Trace", "", "Negative"),
        lab("Dipstick nitrites", "Negative", "", "Negative"),
        lab("Microscopy: red cells", "> 100, dysmorphic", "/HPF", "< 3", "high"),
        lab("Microscopy: casts", "Red cell casts", "", "None", "high"),
        lab("Urine protein:creatinine ratio", "120", "mg/mmol", "< 20", "high"),
      ],
    },
    {
      id: "bloods",
      kind: "lab_table",
      title: "Blood results",
      rows: [
        lab("Creatinine", "92", "µmol/L", "30–60 (age 8)", "high"),
        lab("Urea", "11.2", "mmol/L", "2.5–6.5", "high"),
        lab("Potassium", "5.2", "mmol/L", "3.5–5.0", "high"),
        lab("Albumin", "33", "g/L", "35–50", "low"),
        lab("Complement C3", "0.28", "g/L", "0.90–1.80", "low"),
        lab("Complement C4", "0.22", "g/L", "0.10–0.40"),
        lab("Anti-streptolysin O titre", "640", "IU/mL", "< 200", "high"),
        lab("Haemoglobin", "11.2", "g/dL", "11.5–15.5", "low"),
      ],
      footnote: "Example paediatric reference ranges only.",
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        {
          label: "Blood pressure",
          value: "132/88 mmHg (above the 99th centile for age)",
          flag: "critical",
        },
        { label: "Heart rate", value: "96/min", flag: "normal" },
        { label: "Respiratory rate", value: "22/min", flag: "normal" },
        { label: "Urine output", value: "About 0.5 mL/kg/hour", flag: "abnormal" },
        { label: "Weight", value: "25 kg (1.5 kg above last month)", flag: "abnormal" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Dipstick, then microscopy, then bloods — read in the light of the BP.",
      "Interpret dipstick and microscopy together, then renal function, complement and serology, alongside BP and fluid status.",
    ),
    DATA_SECTIONS.abnormalities(
      "What do red cell casts tell you about where the blood comes from?",
      "Glomerular haematuria (dysmorphic red cells and red cell casts), moderate proteinuria, raised creatinine, low C3 with normal C4, and a high ASO titre.",
    ),
    DATA_SECTIONS.interpretation(
      "Nephritic or nephrotic? And what is the trigger?",
      "Nephritic syndrome from acute post-streptococcal glomerulonephritis: haematuria, hypertension, oliguria and oedema two weeks after a sore throat.",
    ),
    DATA_SECTIONS.significance(
      "What are the dangers in the next few days?",
      "Fluid overload, hypertensive encephalopathy, pulmonary oedema, hyperkalaemia and acute kidney injury.",
    ),
    DATA_SECTIONS.next(
      "Fluid, salt, BP, monitoring — and follow-up.",
      "Restrict fluid and salt, monitor BP, weight, output and U&E, use furosemide and antihypertensives if needed, treat streptococcus, and recheck C3 in 6–8 weeks.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "gn_approach",
        "systematic",
        "review",
        "Interprets dipstick and microscopy together and in the context of BP and fluid status",
        1,
        "Combines dipstick, microscopy, bloods and the clinical picture (BP, oedema, output).",
        {
          prompt: "How should you approach these results?",
          type: "single",
          options: [
            [
              "combined",
              "Read dipstick with microscopy, then renal function and complement, alongside BP and fluid status",
              true,
            ],
            ["dipstick_only", "Base the diagnosis on the dipstick alone", false],
            ["nitrites", "Start with nitrites to decide about infection", false],
          ],
          explanation:
            "A dipstick cannot tell glomerular from lower-tract bleeding; microscopy can.",
        },
      ),
      rubricItem(
        "gn_urine",
        "abnormalities",
        "abnormalities",
        "Identifies glomerular haematuria with red cell casts and proteinuria",
        3,
        "Blood +++, dysmorphic red cells and red cell casts (glomerular), protein ++ / uPCR 120 (sub-nephrotic).",
        {
          prompt: "Which urine findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["haematuria", "Heavy haematuria with dysmorphic red cells", true],
            ["casts", "Red cell casts", true],
            ["proteinuria", "Proteinuria below the nephrotic range", true],
            ["uti", "Findings of a urinary tract infection", false],
          ],
          explanation:
            "Red cell casts form in the tubules from glomerular bleeding. Nitrites are negative and leucocytes only trace, so infection is unlikely.",
        },
      ),
      rubricItem(
        "gn_bloods",
        "abnormalities",
        "abnormalities",
        "Identifies raised creatinine, low C3 with normal C4, and a raised ASO titre",
        2,
        "Creatinine 92 (raised for age), C3 low with C4 normal (alternative pathway), ASO 640 (recent streptococcal infection), K⁺ 5.2.",
        {
          prompt: "Which blood findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["creat", "Creatinine raised for his age", true],
            ["c3", "Low C3 with normal C4", true],
            ["aso", "Raised anti-streptolysin O titre", true],
            ["albumin", "Albumin below 25 g/L", false],
          ],
          explanation:
            "An albumin of 33 is only mildly low; nephrotic syndrome would have albumin usually below 25 g/L with heavy proteinuria.",
        },
      ),
      rubricItem(
        "gn_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses acute post-streptococcal glomerulonephritis (nephritic syndrome)",
        3,
        "Nephritic syndrome due to post-streptococcal GN (latent period ~2 weeks, low C3, high ASO).",
        {
          prompt: "What is the most likely diagnosis?",
          type: "single",
          options: [
            ["psgn", "Acute post-streptococcal glomerulonephritis", true],
            ["mcd", "Minimal change nephrotic syndrome", false],
            ["iga", "IgA nephropathy", false],
            ["uti", "Pyelonephritis", false],
          ],
          explanation:
            "Haematuria, hypertension and oedema two weeks after a sore throat with low C3 and a raised ASO is classic. IgA nephropathy causes haematuria within 1–2 days of infection with normal complement.",
        },
      ),
      rubricItem(
        "gn_danger",
        "significance",
        "significance",
        "Recognises the dangers of fluid overload and severe hypertension",
        3,
        "Stage 2 hypertension with weight gain and oliguria: risk of hypertensive encephalopathy, pulmonary oedema, hyperkalaemia; fluid must be restricted, not pushed.",
        {
          prompt: "His urine output is low. What should you do about fluids?",
          type: "single",
          options: [
            ["restrict", "Restrict fluids: he is fluid-overloaded and hypertensive", true],
            [
              "bolus",
              "Give an IV fluid bolus to improve urine output",
              false,
              "Fluid boluses in nephritic syndrome can precipitate pulmonary oedema and hypertensive encephalopathy.",
            ],
          ],
          explanation:
            "Oliguria here reflects reduced filtration, not dehydration; he has gained weight and is hypertensive.",
        },
        true,
      ),
      rubricItem(
        "gn_management",
        "next_steps",
        "next",
        "Restricts fluid and salt, monitors closely, and treats hypertension and the infection",
        3,
        "Fluid restriction (insensible losses + output), low-salt diet, daily weight, BP and U&E, furosemide ± antihypertensive (e.g. amlodipine), a course of penicillin or amoxicillin.",
        {
          prompt: "Which steps are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["fluid_salt", "Fluid and salt restriction", true],
            ["monitor", "Daily weight, regular BP, urine output and U&E", true],
            ["diuretic", "Furosemide, with an antihypertensive if BP remains high", true],
            [
              "penicillin",
              "A course of penicillin (or amoxicillin) to clear the streptococcus",
              true,
            ],
            ["steroids", "High-dose steroids", false],
          ],
          explanation:
            "Management is supportive; steroids are not indicated. Antibiotics treat the infection and protect contacts but do not change the renal course.",
        },
      ),
      rubricItem(
        "gn_followup",
        "next_steps",
        "next",
        "Plans to recheck C3 in 6–8 weeks and follow up haematuria and BP",
        1,
        "C3 should normalise within 6–8 weeks; persistent low C3 or worsening function needs nephrology review/biopsy.",
        {
          prompt: "What follow-up is needed?",
          type: "single",
          options: [
            ["c3", "Recheck C3 in 6–8 weeks, with BP and urine checks until resolution", true],
            ["none", "No follow-up once the urine looks normal", false],
            ["biopsy_now", "Kidney biopsy for every child now", false],
          ],
          explanation:
            "Persistently low complement suggests another diagnosis, such as membranoproliferative GN or lupus.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "gn_iga",
      "Which feature points to IgA nephropathy rather than post-streptococcal GN?",
      "single",
      [
        [
          "synpharyngitic",
          "Visible haematuria within 1–2 days of a sore throat, with normal complement",
          true,
        ],
        ["latent", "Haematuria two weeks after a sore throat", false],
        ["low_c3", "A low C3", false],
      ],
      "IgA nephropathy is 'synpharyngitic'; post-streptococcal GN follows after a latent period of 1–3 weeks (longer after skin infection).",
      { focus: "differentials" },
    ),
    question(
      "gn_biopsy",
      "Which features would prompt nephrology referral or biopsy? Select all that apply.",
      "multi",
      [
        ["c3", "C3 still low after 8 weeks", true],
        ["nephrotic", "Nephrotic-range proteinuria", true],
        ["creat", "Rapidly rising creatinine", true],
        ["typical", "A typical course that is resolving", false],
      ],
      "An atypical course suggests rapidly progressive or another glomerulonephritis.",
      { focus: "safety" },
    ),
    question(
      "gn_nephrotic",
      "How does nephrotic syndrome differ from nephritic syndrome?",
      "single",
      [
        [
          "nephrotic",
          "Heavy proteinuria, low albumin and oedema, usually without significant haematuria or hypertension",
          true,
        ],
        ["same", "They are the same", false],
        ["haematuria", "Nephrotic syndrome causes heavier haematuria", false],
      ],
      "Nephritic syndrome is dominated by haematuria, hypertension, oliguria and reduced kidney function.",
      { focus: "interpretation" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Haematuria with dysmorphic red cells and red cell casts",
      "Proteinuria (uPCR 120 mg/mmol)",
      "Creatinine 92 µmol/L; potassium 5.2",
      "Low C3, normal C4, ASO 640",
      "BP 132/88; weight gain; oliguria",
    ],
    diagnosis: "Acute post-streptococcal glomerulonephritis (nephritic syndrome) with hypertension",
    safetyPriorities: [
      "Restrict fluid; never give fluid boluses for the oliguria",
      "Control blood pressure and monitor potassium",
    ],
  },
};

export const CRYPTOCOCCAL_CSF_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_013",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "CSF Analysis: Headache in Advanced HIV",
  setting: "Medical ward",
  scenario: {
    specialty: "Infectious disease",
    system: "Neurological",
    difficulty: "advanced",
    summary:
      "A 36-year-old man with newly diagnosed advanced HIV has two weeks of worsening headache. Interpret his lumbar puncture results and plan treatment, including when to start ART.",
    objectives: [
      "Interpret CSF opening pressure, cells, protein, glucose and microbiology",
      "Recognise cryptococcal meningitis and raised intracranial pressure",
      "Plan antifungal induction and timing of antiretroviral therapy",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Evans Onyango, aged 36, was diagnosed with HIV last week (CD4 count 48 cells/µL) and has not yet started ART. He has two weeks of worsening headache, fever, vomiting and blurred vision. CT head showed no mass lesion. His lumbar puncture results are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the CSF results and plan management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "Here are his CSF results. Take me through them.",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Cerebrospinal fluid analysis",
  materials: [
    {
      id: "csf",
      kind: "lab_table",
      title: "Cerebrospinal fluid",
      rows: [
        lab("Opening pressure", "34", "cmH₂O", "10–20", "critical"),
        lab("Appearance", "Clear", "", "Clear"),
        lab("White cells", "18", "cells/µL", "< 5", "high"),
        lab("Lymphocytes", "90", "%", "—"),
        lab("Protein", "0.9", "g/L", "0.15–0.45", "high"),
        lab("Glucose", "1.8", "mmol/L", "About 60% of blood glucose", "low"),
        lab("Paired blood glucose", "5.2", "mmol/L", "4.0–7.8"),
        lab("Gram stain", "No organisms", "", "No organisms"),
        lab("India ink", "Encapsulated yeasts seen", "", "Negative", "critical"),
        lab("CSF cryptococcal antigen (lateral flow)", "Positive", "", "Negative", "critical"),
        lab("CSF Xpert MTB/RIF Ultra", "Not detected", "", "Not detected"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "bloods",
      kind: "lab_table",
      title: "Blood results",
      rows: [
        lab("CD4 count", "48", "cells/µL", "500–1500", "low"),
        lab("Serum cryptococcal antigen", "Positive", "", "Negative", "high"),
        lab("Creatinine", "74", "µmol/L", "60–110"),
        lab("Potassium", "3.9", "mmol/L", "3.5–5.0"),
        lab("Haemoglobin", "10.8", "g/dL", "13.0–17.0", "low"),
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Opening pressure, appearance, cells, protein, glucose ratio, then microbiology.",
      "Always record the opening pressure and compare CSF glucose with a paired blood glucose.",
    ),
    DATA_SECTIONS.abnormalities(
      "What is the glucose ratio, and what does the India ink show?",
      "Very high opening pressure, mild lymphocytic pleocytosis, raised protein, low glucose ratio (0.35), yeasts on India ink and a positive CrAg.",
    ),
    DATA_SECTIONS.interpretation(
      "Put the microbiology and the CD4 count together.",
      "Cryptococcal meningitis in advanced HIV, with raised intracranial pressure.",
    ),
    DATA_SECTIONS.significance(
      "What causes most early deaths and blindness here?",
      "Raised intracranial pressure; it needs therapeutic lumbar punctures, not steroids or mannitol.",
    ),
    DATA_SECTIONS.next(
      "Induction, pressure, toxicity monitoring — and ART timing.",
      "Amphotericin-based induction with flucytosine (and fluconazole) per WHO guidance, repeated therapeutic LPs, electrolyte and renal monitoring, and ART deferred for 4–6 weeks.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "csf_approach",
        "systematic",
        "review",
        "Reviews opening pressure and compares CSF glucose with blood glucose",
        1,
        "Mentions opening pressure and CSF:blood glucose ratio before microbiology.",
        {
          prompt: "Which two values are most often missed in CSF interpretation?",
          type: "single",
          options: [
            ["pressure_ratio", "The opening pressure and the CSF:blood glucose ratio", true],
            ["appearance", "The appearance and colour", false],
            ["gram", "The Gram stain and culture", false],
          ],
          explanation:
            "Opening pressure guides life-saving treatment in cryptococcal meningitis, and CSF glucose is only meaningful against blood glucose.",
        },
      ),
      rubricItem(
        "csf_abnormal",
        "abnormalities",
        "abnormalities",
        "Identifies high opening pressure, lymphocytic pleocytosis, high protein and a low glucose ratio",
        3,
        "OP 34 cmH₂O, WCC 18 (90% lymphocytes), protein 0.9, glucose ratio ≈ 0.35.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["pressure", "Raised opening pressure", true],
            ["lymph", "A mild lymphocytic pleocytosis", true],
            ["protein", "Raised protein", true],
            ["glucose", "Low CSF:blood glucose ratio", true],
            ["neutrophil", "A marked neutrophil predominance", false],
          ],
          explanation:
            "A mild lymphocytic response is typical; with a CD4 of 48 the inflammatory response may be minimal.",
        },
      ),
      rubricItem(
        "csf_micro",
        "abnormalities",
        "abnormalities",
        "Identifies encapsulated yeasts on India ink and positive cryptococcal antigen",
        2,
        "India ink: encapsulated yeasts; CSF and serum CrAg positive; Xpert negative.",
        {
          prompt: "What does the microbiology show?",
          type: "single",
          options: [
            [
              "crypto",
              "Encapsulated yeasts and positive cryptococcal antigen; TB PCR not detected",
              true,
            ],
            ["tb", "Mycobacterium tuberculosis", false],
            ["bacteria", "Bacterial meningitis", false],
          ],
          explanation:
            "CrAg lateral flow is highly sensitive and specific; India ink is less sensitive but confirms yeasts.",
        },
      ),
      rubricItem(
        "csf_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses cryptococcal meningitis in advanced HIV with raised intracranial pressure",
        3,
        "Cryptococcal meningitis, advanced HIV (CD4 48), raised ICP.",
        {
          prompt: "What is the diagnosis?",
          type: "single",
          options: [
            ["crypto", "Cryptococcal meningitis with raised intracranial pressure", true],
            ["tbm", "Tuberculous meningitis", false],
            ["viral", "Viral meningitis", false],
            ["toxo", "Cerebral toxoplasmosis", false],
          ],
          explanation:
            "TB meningitis remains a differential in this setting, but the microbiology confirms Cryptococcus; toxoplasmosis causes ring-enhancing lesions on CT.",
        },
      ),
      rubricItem(
        "csf_pressure",
        "significance",
        "significance",
        "Manages raised pressure with therapeutic lumbar punctures, not steroids",
        3,
        "Therapeutic LP to reduce pressure (to < 20 cmH₂O or by 50%), repeated daily until stable; avoid steroids, mannitol and acetazolamide.",
        {
          prompt: "How should the raised pressure be treated?",
          type: "single",
          options: [
            ["therapeutic_lp", "Repeated therapeutic lumbar punctures", true],
            [
              "dexamethasone",
              "Dexamethasone to reduce brain swelling",
              false,
              "Steroids worsen outcomes in cryptococcal meningitis.",
            ],
            ["mannitol", "Mannitol", false],
          ],
          explanation:
            "Raised pressure causes headache, blindness and death; draining CSF is the effective treatment.",
        },
        true,
      ),
      rubricItem(
        "csf_induction",
        "next_steps",
        "next",
        "Starts amphotericin-based induction with flucytosine and monitors toxicity",
        3,
        "WHO preferred: single high-dose liposomal amphotericin B with 14 days flucytosine and fluconazole (or 1 week amphotericin deoxycholate + flucytosine); pre-hydration; monitor K⁺, Mg²⁺, creatinine, Hb.",
        {
          prompt: "Which statements about induction treatment are correct? Select all that apply.",
          type: "multi",
          options: [
            [
              "ampho",
              "Amphotericin B-based therapy with flucytosine (plus fluconazole) per WHO guidance",
              true,
            ],
            ["monitor", "Monitor potassium, magnesium, creatinine and haemoglobin", true],
            ["hydrate", "Give pre-hydration and potassium supplements with amphotericin", true],
            ["fluconazole_low", "Fluconazole 200 mg daily alone", false],
          ],
          explanation: "Low-dose fluconazole alone is maintenance therapy, not induction.",
        },
      ),
      rubricItem(
        "csf_art",
        "next_steps",
        "next",
        "Defers ART for 4–6 weeks after starting antifungal treatment",
        2,
        "Starting ART immediately in cryptococcal meningitis increases mortality (IRIS); defer 4–6 weeks.",
        {
          prompt: "When should ART start?",
          type: "single",
          options: [
            ["defer", "4–6 weeks after starting antifungal treatment", true],
            [
              "today",
              "Today, alongside amphotericin",
              false,
              "Immediate ART in cryptococcal meningitis increases mortality from immune reconstitution inflammatory syndrome.",
            ],
            ["never", "Not until the CD4 count recovers", false],
          ],
          explanation:
            "This is an exception to the usual rapid start of ART: in cryptococcal (and TB) meningitis, early ART increases deaths.",
        },
        true,
      ),
    ],
  },
  examinerQuestions: [
    question(
      "csf_cell_count",
      "Why is a near-normal CSF white count not reassuring in advanced HIV?",
      "single",
      [
        ["immune", "Severe immunosuppression can blunt the inflammatory response", true],
        ["normal", "A normal count always excludes meningitis", false],
        ["lab", "It is always a laboratory error", false],
      ],
      "Low cell counts are associated with a high fungal burden and worse outcomes.",
      { focus: "interpretation" },
    ),
    question(
      "csf_screen",
      "How can cryptococcal meningitis be prevented in people starting ART with a low CD4 count?",
      "single",
      [
        [
          "crag_screen",
          "Serum CrAg screening and pre-emptive fluconazole for those who test positive",
          true,
        ],
        ["lp_all", "A lumbar puncture for everyone with HIV", false],
        ["none", "It cannot be prevented", false],
      ],
      "WHO recommends CrAg screening for adults with advanced HIV before ART; positive patients are assessed for meningitis and given pre-emptive fluconazole.",
      { focus: "management" },
    ),
    question(
      "csf_ampho",
      "Which are recognised adverse effects of amphotericin B deoxycholate? Select all that apply.",
      "multi",
      [
        ["renal", "Nephrotoxicity", true],
        ["hypok", "Hypokalaemia", true],
        ["hypomg", "Hypomagnesaemia", true],
        ["anaemia", "Anaemia", true],
        ["hyperk", "Hyperkalaemia", false],
      ],
      "Pre-hydration, electrolyte replacement and twice-weekly monitoring reduce harm.",
      { focus: "safety" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "Opening pressure 34 cmH₂O",
      "WCC 18 (90% lymphocytes); protein 0.9 g/L; glucose 1.8 vs blood 5.2",
      "India ink yeasts; CSF and serum CrAg positive",
      "CD4 48 cells/µL; not on ART",
    ],
    diagnosis: "Cryptococcal meningitis with raised intracranial pressure in advanced HIV",
    safetyPriorities: [
      "Therapeutic LPs for raised pressure; no steroids",
      "Defer ART for 4–6 weeks",
      "Monitor amphotericin toxicity",
    ],
  },
};

export const SEVERE_MALARIA_STATION: OsceTaskStation = {
  kind: "task",
  id: "osce_data_015",
  type: "data_interpretation",
  reviewStatus: "needs_clinician_review",
  title: "Blood Film and Bloods: Fever After Travel",
  setting: "Emergency department, Nairobi",
  scenario: {
    specialty: "Infectious disease",
    system: "Haematology",
    difficulty: "intermediate",
    summary:
      "A 28-year-old man from Nairobi has fever, vomiting and confusion after visiting family in a high-transmission area. Interpret his malaria tests and blood results and identify severe malaria.",
    objectives: [
      "Interpret malaria diagnostics, including parasitaemia",
      "Apply WHO criteria for severe falciparum malaria",
      "Start IV artesunate and supportive care safely",
    ],
  },
  readingSeconds: 60,
  taskSeconds: 360,
  vivaSeconds: 120,
  candidateInstructions:
    "Mr Collins Wafula, aged 28, lives in Nairobi and returned 12 days ago from visiting family in Busia. He has had four days of fever, rigors and vomiting and is now confused and yellow. His malaria tests, blood results and observations are on the desk. Interpret them and answer the station tasks. The examiner will then ask you three questions.",
  stationTask: "Interpret the results and outline immediate management.",
  restrictions: ["No patient is present.", "Use only the materials provided."],
  actor: DR_AMBROSE_ACTOR,
  openingLine: "His film and bloods are back. What do you make of them?",
  workspaceEyebrow: "Station materials",
  workspaceTitle: "Malaria investigations",
  materials: [
    {
      id: "malaria",
      kind: "lab_table",
      title: "Malaria investigations",
      rows: [
        lab("Malaria RDT (HRP2)", "Positive", "", "Negative", "high"),
        lab("Thick and thin film: species", "Plasmodium falciparum", "", "None seen", "critical"),
        lab("Parasitaemia", "12", "% of red cells", "0", "critical"),
      ],
    },
    {
      id: "bloods",
      kind: "lab_table",
      title: "Blood results",
      rows: [
        lab("Haemoglobin", "7.6", "g/dL", "13.0–17.0", "low"),
        lab("White cell count", "6.1", "× 10⁹/L", "4.0–11.0"),
        lab("Platelets", "38", "× 10⁹/L", "150–400", "low"),
        lab("Glucose", "2.1", "mmol/L", "4.0–7.8", "critical"),
        lab("Creatinine", "290", "µmol/L", "60–110", "high"),
        lab("Bilirubin", "64", "µmol/L", "3–21", "high"),
        lab("Lactate", "5.6", "mmol/L", "0.5–2.0", "critical"),
        lab("Bicarbonate", "13", "mmol/L", "22–29", "low"),
        lab("Sodium", "134", "mmol/L", "135–145", "low"),
        lab("Potassium", "4.6", "mmol/L", "3.5–5.0"),
      ],
      footnote: "Example reference ranges only.",
    },
    {
      id: "obs",
      kind: "observations",
      title: "Observations",
      items: [
        { label: "Temperature", value: "39.4 °C", flag: "abnormal" },
        { label: "Heart rate", value: "118/min", flag: "abnormal" },
        { label: "Blood pressure", value: "98/60 mmHg", flag: "abnormal" },
        { label: "Respiratory rate", value: "28/min", flag: "abnormal" },
        { label: "SpO₂", value: "95% on air", flag: "normal" },
        { label: "Consciousness", value: "Confused, GCS 13", flag: "critical" },
      ],
    },
  ],
  sections: [
    DATA_SECTIONS.review(
      "Confirm the species and parasitaemia, then check every organ system.",
      "Confirm falciparum malaria and the parasite load, then screen systematically for WHO severity criteria.",
    ),
    DATA_SECTIONS.abnormalities(
      "Glucose, kidneys, acid–base, liver, blood counts.",
      "12% parasitaemia, hypoglycaemia, renal impairment, lactic acidosis, jaundice, anaemia and thrombocytopenia.",
    ),
    DATA_SECTIONS.interpretation(
      "How many severity criteria does he meet?",
      "Severe falciparum malaria: impaired consciousness, hyperparasitaemia, hypoglycaemia, acidosis, renal impairment and jaundice.",
    ),
    DATA_SECTIONS.significance(
      "Why is he at particular risk?",
      "He lives in a low-transmission area and has little immunity; severe malaria has a high mortality without prompt parenteral treatment.",
    ),
    DATA_SECTIONS.next(
      "Which drug, which route — and what must be corrected now?",
      "IV artesunate immediately, correct hypoglycaemia, cautious fluids, blood cultures and antibiotics, close glucose and renal monitoring, HDU care.",
    ),
  ],
  rubric: {
    criteria: DATA_CRITERIA,
    items: [
      rubricItem(
        "mal_approach",
        "systematic",
        "review",
        "Confirms species and parasitaemia, then screens systematically for severity",
        1,
        "States RDT/film confirm P. falciparum, notes parasitaemia, then reviews organ function against severity criteria.",
        {
          prompt: "How should you approach these results?",
          type: "single",
          options: [
            [
              "severity",
              "Confirm the species and parasitaemia, then check each organ system for severity criteria",
              true,
            ],
            ["rdt_only", "Stop once the RDT is positive", false],
            ["fbc_only", "Look only at the blood count", false],
          ],
          explanation:
            "The decision between oral and intravenous treatment depends on severity, not just the diagnosis.",
        },
      ),
      rubricItem(
        "mal_metabolic",
        "abnormalities",
        "abnormalities",
        "Identifies hyperparasitaemia, hypoglycaemia, renal impairment and lactic acidosis",
        3,
        "Parasitaemia 12%; glucose 2.1; creatinine 290; lactate 5.6 with bicarbonate 13.",
        {
          prompt: "Which findings are present? Select all that apply.",
          type: "multi",
          options: [
            ["parasites", "Parasitaemia above 10%", true],
            ["glucose", "Hypoglycaemia", true],
            ["renal", "Renal impairment", true],
            ["acidosis", "Lactic acidosis", true],
            ["wcc", "A raised white cell count", false],
          ],
          explanation:
            "The white cell count is normal, which is common in malaria; a raised count should prompt a search for bacterial co-infection.",
        },
      ),
      rubricItem(
        "mal_haem_liver",
        "abnormalities",
        "abnormalities",
        "Identifies anaemia, thrombocytopenia and jaundice",
        1,
        "Hb 7.6, platelets 38, bilirubin 64.",
        {
          prompt: "Which other abnormalities are present? Select all that apply.",
          type: "multi",
          options: [
            ["anaemia", "Anaemia", true],
            ["platelets", "Thrombocytopenia", true],
            ["jaundice", "Raised bilirubin", true],
            ["hyperkalaemia", "Hyperkalaemia", false],
          ],
          explanation:
            "Thrombocytopenia is very common in malaria and rarely causes bleeding on its own.",
        },
      ),
      rubricItem(
        "mal_diagnosis",
        "diagnosis",
        "interpretation",
        "Diagnoses severe falciparum malaria",
        3,
        "Severe P. falciparum malaria meeting several WHO criteria (impaired consciousness, hyperparasitaemia > 10%, glucose < 2.2, creatinine > 265, lactate ≥ 5 / HCO₃⁻ < 15, bilirubin > 50 with parasitaemia).",
        {
          prompt: "What is the diagnosis?",
          type: "single",
          options: [
            ["severe", "Severe falciparum malaria", true],
            ["uncomplicated", "Uncomplicated falciparum malaria", false],
            ["vivax", "Plasmodium vivax malaria", false],
            ["typhoid", "Typhoid fever", false],
          ],
          explanation: "Any single WHO severity criterion makes malaria severe; he has several.",
        },
      ),
      rubricItem(
        "mal_urgency",
        "significance",
        "significance",
        "Recognises a medical emergency requiring parenteral treatment and high-dependency care",
        2,
        "High mortality; non-immune adult; needs IV treatment now and HDU/ICU-level monitoring.",
        {
          prompt: "Can he be treated with oral tablets at home?",
          type: "single",
          options: [
            ["no", "No: severe malaria needs parenteral treatment and close monitoring", true],
            [
              "oral",
              "Yes: oral artemether–lumefantrine at home",
              false,
              "Oral treatment of severe malaria in a vomiting, confused patient risks death.",
            ],
          ],
          explanation:
            "He is vomiting and confused, and severe malaria needs rapid parasite clearance with IV artesunate.",
        },
        true,
      ),
      rubricItem(
        "mal_artesunate",
        "next_steps",
        "next",
        "Gives IV artesunate immediately, followed by a full oral ACT course",
        3,
        "IV artesunate 2.4 mg/kg at 0, 12 and 24 hours, then daily until able to take oral medicine (at least 24 h), then a full course of an ACT.",
        {
          prompt: "Which antimalarial should he receive?",
          type: "single",
          options: [
            [
              "artesunate",
              "IV artesunate now, then a full oral ACT course when he can take tablets",
              true,
            ],
            ["chloroquine", "Chloroquine", false],
            ["doxy", "Doxycycline alone", false],
          ],
          explanation:
            "IV artesunate reduces mortality compared with quinine and is first-line for severe malaria in adults and children.",
        },
        true,
      ),
      rubricItem(
        "mal_supportive",
        "next_steps",
        "next",
        "Corrects hypoglycaemia, gives cautious fluids, takes blood cultures and monitors closely",
        3,
        "IV dextrose with repeat glucose (at least 4-hourly); cautious fluids avoiding large boluses; blood cultures ± empirical antibiotics; renal monitoring/RRT if needed; transfuse if Hb < 7.",
        {
          prompt: "Which supportive measures are appropriate? Select all that apply.",
          type: "multi",
          options: [
            ["dextrose", "IV dextrose now, with frequent glucose checks", true],
            ["cautious", "Cautious IV fluids with careful reassessment", true],
            [
              "cultures",
              "Blood cultures and empirical antibiotics for possible co-infection",
              true,
            ],
            ["renal", "Close monitoring of urine output and renal function", true],
            ["steroids", "Dexamethasone for cerebral involvement", false],
          ],
          explanation:
            "Steroids are harmful in cerebral malaria. Large fluid boluses risk pulmonary oedema.",
        },
      ),
    ],
  },
  examinerQuestions: [
    question(
      "mal_quinine",
      "Why is IV artesunate preferred to IV quinine?",
      "single",
      [
        ["mortality", "It lowers mortality and causes less hypoglycaemia", true],
        ["cheaper", "It is cheaper", false],
        ["oral", "It can only be given orally", false],
      ],
      "Large trials in Asia (SEAQUAMAT) and Africa (AQUAMAT) showed lower mortality with artesunate. Quinine stimulates insulin release and causes hypoglycaemia.",
      { focus: "management" },
    ),
    question(
      "mal_pads",
      "What follow-up is needed after IV artesunate?",
      "single",
      [
        [
          "haemolysis",
          "Check haemoglobin over the following four weeks for delayed haemolysis",
          true,
        ],
        ["none", "None once he is discharged", false],
        ["film_daily", "Daily blood films for a year", false],
      ],
      "Post-artesunate delayed haemolysis can occur 1–3 weeks after treatment, especially with high parasitaemia.",
      { focus: "safety" },
    ),
    question(
      "mal_immunity",
      "Why is a Nairobi resident at higher risk of severe malaria than someone living in Busia?",
      "single",
      [
        ["immunity", "People from low-transmission areas have little acquired immunity", true],
        ["altitude", "Altitude makes the parasite more virulent", false],
        ["species", "A different species circulates in Nairobi", false],
      ],
      "Partial immunity from repeated exposure reduces severe disease; non-immune travellers progress quickly.",
      { focus: "reasoning" },
    ),
  ],
  hintCost: 1,
  standardSetting: { passMarkApproved: false },
  clinicalTruth: {
    keyFindings: [
      "P. falciparum with 12% parasitaemia",
      "Glucose 2.1 mmol/L; lactate 5.6; bicarbonate 13",
      "Creatinine 290 µmol/L; bilirubin 64 µmol/L",
      "Hb 7.6 g/dL; platelets 38 × 10⁹/L",
      "Confused (GCS 13)",
    ],
    diagnosis: "Severe falciparum malaria in a non-immune adult",
    safetyPriorities: [
      "IV artesunate without delay",
      "Correct and monitor glucose",
      "Avoid large fluid boluses and steroids",
    ],
  },
};
