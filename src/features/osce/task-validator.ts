import type { OsceTaskStation } from "./task-schema.js";
import type { OsceValidationIssue } from "./validator.js";

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

/** Structural checks for task-station content (rubric, sections, keys). */
export function validateTaskStation(station: OsceTaskStation): OsceValidationIssue[] {
  const issues: OsceValidationIssue[] = [];
  const sectionIds = new Set(station.sections.map((section) => section.id));
  const criterionIds = new Set(station.rubric.criteria.map((criterion) => criterion.id));

  if (station.taskSeconds <= 0 || station.vivaSeconds < 30 || station.readingSeconds < 0) {
    issues.push({
      path: "timing",
      message: "Task time must be positive and the viva at least 30 seconds.",
    });
  }
  if (!station.materials.length)
    issues.push({ path: "materials", message: "Add clinical material." });
  if (!station.sections.length) issues.push({ path: "sections", message: "Add task sections." });
  if (station.actor.kind === "clinician" && !station.actor.avatar) {
    issues.push({ path: "actor.avatar", message: "A clinician actor needs an avatar." });
  }
  if (station.type === "handover" && !station.handoverFormat) {
    issues.push({
      path: "handoverFormat",
      message: "Handover stations must declare SBAR or case presentation.",
    });
  }
  for (const id of duplicates(station.sections.map((section) => section.id))) {
    issues.push({ path: "sections", message: `Duplicate section ID: ${id}.` });
  }
  for (const id of duplicates(station.rubric.items.map((item) => item.id))) {
    issues.push({ path: "rubric.items", message: `Duplicate rubric item ID: ${id}.` });
  }
  for (const id of duplicates(station.materials.map((material) => material.id))) {
    issues.push({ path: "materials", message: `Duplicate material ID: ${id}.` });
  }
  for (const section of station.sections) {
    if (!station.rubric.items.some((item) => item.sectionId === section.id)) {
      issues.push({ path: `sections.${section.id}`, message: "Section has no rubric items." });
    }
  }
  for (const criterion of station.rubric.criteria) {
    if (!station.rubric.items.some((item) => item.criterionId === criterion.id)) {
      issues.push({
        path: `rubric.criteria.${criterion.id}`,
        message: "Criterion has no rubric items.",
      });
    }
  }
  for (const item of station.rubric.items) {
    const path = `rubric.items.${item.id}`;
    if (!sectionIds.has(item.sectionId))
      issues.push({ path, message: `Unknown section: ${item.sectionId}.` });
    if (!criterionIds.has(item.criterionId)) {
      issues.push({ path, message: `Unknown criterion: ${item.criterionId}.` });
    }
    if (!(item.marks > 0)) issues.push({ path, message: "Marks must be positive." });
    if (!item.aiGuidance.trim())
      issues.push({ path, message: "AI evidence guidance is required." });
    const correct = item.guided.options.filter((option) => option.correct).length;
    if (item.guided.type === "single" && correct !== 1) {
      issues.push({ path, message: "Single-choice items need exactly one correct option." });
    }
    if (item.guided.type === "multi" && correct < 1) {
      issues.push({ path, message: "Multi-select items need at least one correct option." });
    }
    if (item.guided.options.some((option) => option.correct && option.unsafe)) {
      issues.push({ path, message: "A correct option cannot be marked unsafe." });
    }
    for (const id of duplicates(item.guided.options.map((option) => option.id))) {
      issues.push({ path, message: `Duplicate option ID: ${id}.` });
    }
  }
  if (station.examinerQuestions.length !== 3) {
    issues.push({
      path: "examinerQuestions",
      message: "A station must have exactly three viva questions.",
    });
  }
  for (const question of station.examinerQuestions) {
    const correct = question.options.filter((option) => option.correct).length;
    if (correct < 1 || (question.type === "single" && correct !== 1)) {
      issues.push({ path: `examinerQuestions.${question.id}`, message: "Invalid answer key." });
    }
  }
  if (!station.clinicalTruth.keyFindings.length || !station.clinicalTruth.diagnosis.trim()) {
    issues.push({ path: "clinicalTruth", message: "Ground truth for marking is required." });
  }
  if (!station.scenario.objectives.length) {
    issues.push({ path: "scenario.objectives", message: "List at least one learning objective." });
  }
  return issues;
}

export function assertValidTaskStation(station: OsceTaskStation): void {
  const issues = validateTaskStation(station);
  if (!issues.length) return;
  throw new Error(
    `Invalid OSCE task station ${station.id}:\n${issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n")}`,
  );
}
