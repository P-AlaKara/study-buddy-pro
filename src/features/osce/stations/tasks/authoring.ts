import type { LabRowItem, TaskOption, TaskRubricItem, TaskSection } from "../../task-schema.js";

type OptionTuple = [id: string, text: string, correct: boolean, unsafe?: string];

/** rubricItem(id, criterion, section, label, marks, aiGuidance, guided, safetyCritical) */
export function rubricItem(
  id: string,
  criterionId: string,
  sectionId: string,
  label: string,
  marks: number,
  aiGuidance: string,
  guided: {
    prompt: string;
    type: "single" | "multi";
    options: OptionTuple[];
    explanation: string;
  },
  safetyCritical = false,
): TaskRubricItem {
  return {
    id,
    criterionId,
    sectionId,
    label,
    marks,
    aiGuidance,
    safetyCritical,
    guided: {
      prompt: guided.prompt,
      type: guided.type,
      explanation: guided.explanation,
      options: guided.options.map(([optionId, text, correct, unsafe]): TaskOption => ({
        id: optionId,
        text,
        correct,
        ...(unsafe ? { unsafe } : {}),
      })),
    },
  };
}

export function section(
  id: string,
  label: string,
  title: string,
  prompt: string,
  teachingPoint: string,
  hint: string,
  actorLine?: string,
): TaskSection {
  return {
    id,
    label,
    title,
    prompt,
    placeholder: "Write your answer as you would say it to the examiner…",
    teachingPoint,
    hint,
    ...(actorLine ? { actorLine } : {}),
  };
}

/** lab(parameter, result, unit, reference, flag) */
export function lab(
  parameter: string,
  result: string,
  unit: string,
  reference: string,
  flag: LabRowItem["flag"] = null,
): LabRowItem {
  return { parameter, result, unit, reference, flag };
}

export const DR_AMBROSE_ACTOR = {
  kind: "examiner",
  name: "Dr. Ambrose",
  title: "Examiner",
  sex: "Male",
} as const;

export const DATA_CRITERIA = [
  { id: "systematic", label: "Systematic interpretation" },
  { id: "abnormalities", label: "Recognition of important abnormalities" },
  { id: "diagnosis", label: "Diagnostic accuracy" },
  { id: "significance", label: "Clinical significance" },
  { id: "next_steps", label: "Appropriate next steps" },
];

export const REASONING_CRITERIA = [
  { id: "differentials", label: "Differential diagnoses" },
  { id: "prioritisation", label: "Clinical prioritisation" },
  { id: "investigations", label: "Investigations" },
  { id: "management", label: "Management plan" },
  { id: "safety", label: "Patient safety" },
];

export const HANDOVER_CRITERIA = [
  { id: "completeness", label: "Completeness" },
  { id: "organisation", label: "Organisation" },
  { id: "accuracy", label: "Clinical accuracy" },
  { id: "prioritisation", label: "Prioritisation" },
  { id: "recommendations", label: "Clear recommendations" },
];

/** The five standard Data Interpretation sections. */
export const DATA_SECTIONS = {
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
