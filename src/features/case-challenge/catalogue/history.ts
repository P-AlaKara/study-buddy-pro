import type { HistoryDomain, HistoryGroupId } from "./types.js";

export const HISTORY_GROUPS: ReadonlyArray<{ id: HistoryGroupId; label: string }> = [
  { id: "presenting", label: "Presenting complaint" },
  { id: "background", label: "Patient background" },
  { id: "additional", label: "Additional history" },
];

type DomainInput = Omit<HistoryDomain, "kind" | "minutes" | "cost" | "group"> & {
  minutes?: number;
};

const inGroup = (group: HistoryGroupId, domains: DomainInput[]): HistoryDomain[] =>
  domains.map((domain) => ({ kind: "history", group, minutes: 1, cost: 0, ...domain }));

const WOMEN = { sex: "female", minAge: 11 } as const;

export const HISTORY_DOMAINS: readonly HistoryDomain[] = [
  ...inGroup("presenting", [
    {
      id: "hx.presenting_illness",
      label: "History of presenting illness",
      detail: "How it began and how it has changed",
      fields: ["Onset", "Setting", "Course", "Functional impact"],
    },
    {
      id: "hx.pain",
      label: "Pain assessment",
      detail: "Site, character, radiation, severity",
      fields: [
        "Location",
        "Onset",
        "Character",
        "Radiation",
        "Duration",
        "Severity",
        "Aggravating factors",
        "Relieving factors",
      ],
    },
    {
      id: "hx.associated_symptoms",
      label: "Associated symptoms",
      detail: "What else came with it",
      fields: [],
    },
  ]),
  ...inGroup("background", [
    {
      id: "hx.medical",
      label: "Medical history",
      detail: "Long-term conditions and past illness",
      fields: ["Long-term conditions", "Previous similar episodes", "Hospital admissions"],
    },
    {
      id: "hx.surgical",
      label: "Surgical history",
      detail: "Operations, anaesthetics, injuries",
      fields: ["Operations", "Anaesthetic problems"],
    },
    {
      id: "hx.drugs",
      label: "Drug history",
      detail: "Prescribed, bought and herbal medicines",
      fields: ["Regular medicines", "Over-the-counter or herbal", "Adherence"],
    },
    {
      id: "hx.allergies",
      label: "Allergies",
      detail: "Drugs, food, latex and reactions",
      fields: ["Drug allergies", "Other allergies"],
    },
    {
      id: "hx.family",
      label: "Family history",
      detail: "Illness in close relatives",
      fields: ["Conditions in relatives", "Sudden or early deaths"],
    },
    {
      id: "hx.social",
      label: "Social history",
      detail: "Smoking, alcohol, home and support",
      fields: ["Smoking", "Alcohol", "Recreational drugs", "Home and support"],
    },
  ]),
  ...inGroup("additional", [
    {
      id: "hx.systems_review",
      label: "Review of systems",
      detail: "Quick screen of every other system",
      minutes: 2,
      fields: [
        "General",
        "Cardiovascular",
        "Respiratory",
        "Gastrointestinal",
        "Genitourinary",
        "Neurological",
        "Musculoskeletal and skin",
      ],
    },
    {
      id: "hx.travel_exposure",
      label: "Travel and exposures",
      detail: "Journeys, contacts, food, animals",
      fields: ["Recent travel", "Sick contacts", "Food and water", "Animal or insect exposure"],
    },
    {
      id: "hx.occupational",
      label: "Occupational history",
      detail: "Work, hazards and time off",
      fields: ["Occupation", "Workplace exposures"],
    },
    {
      id: "hx.immunisation",
      label: "Immunisation history",
      detail: "Routine and travel vaccines",
      fields: ["Routine vaccines", "Recent vaccines"],
    },
    {
      id: "hx.mental_health",
      label: "Mental health history",
      detail: "Mood, anxiety, sleep and safety",
      fields: ["Mood", "Anxiety or panic", "Past mental illness", "Thoughts of self-harm"],
    },
    {
      id: "hx.functional",
      label: "Functional history",
      detail: "Mobility, daily tasks, falls",
      fields: ["Usual mobility", "Daily activities", "Recent falls"],
    },
    {
      id: "hx.nutrition",
      label: "Diet and nutrition",
      detail: "Appetite, weight change, intake",
      fields: ["Appetite", "Weight change", "Usual diet"],
    },
    {
      id: "hx.menstrual",
      label: "Menstrual history",
      detail: "Last period, cycle and bleeding",
      appliesTo: WOMEN,
      fields: ["Last menstrual period", "Cycle", "Abnormal bleeding"],
    },
    {
      id: "hx.obstetric",
      label: "Obstetric history",
      detail: "Pregnancies, births and losses",
      appliesTo: WOMEN,
      fields: ["Pregnancies", "Births", "Losses or terminations", "Complications"],
    },
    {
      id: "hx.gynaecological",
      label: "Gynaecological history",
      detail: "Infections, surgery, screening, discharge",
      appliesTo: WOMEN,
      fields: ["Pelvic infections", "Gynaecological surgery", "Cervical screening", "Discharge"],
    },
    {
      id: "hx.sexual",
      label: "Sexual and contraceptive history",
      detail: "Partners, protection, past infections",
      minutes: 2,
      appliesTo: { minAge: 13 },
      fields: ["Partners", "Contraception", "Sexually transmitted infections"],
    },
    {
      id: "hx.birth_development",
      label: "Birth and development",
      detail: "Delivery, growth and milestones",
      appliesTo: { maxAge: 17 },
      fields: ["Birth", "Growth", "Milestones"],
    },
    {
      id: "hx.feeding",
      label: "Feeding history",
      detail: "Milk, solids and wet nappies",
      appliesTo: { maxAge: 5 },
      fields: ["Feeding", "Wet nappies", "Vomiting after feeds"],
    },
  ]),
];
