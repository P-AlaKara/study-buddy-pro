import { catalogueEntry, workbenchKind } from "./catalogue/index.js";
import { isConditionId } from "./results/conditions.js";
import {
  CLUE_TIERS,
  ECG_PRESETS,
  type CaseActionResult,
  type CaseAsset,
  type MedicalCase,
} from "./schema.js";

export interface CaseValidationIssue {
  path: string;
  message: string;
}

const REQUIRED_CLUE_TIERS = ["obvious", "buried", "contradicting"] as const;

export function validateCase(caseDefinition: MedicalCase): CaseValidationIssue[] {
  const issues: CaseValidationIssue[] = [];
  const allActionIds = caseDefinition.actions.map((action) => action.id);
  const actionIds = new Set(allActionIds);
  const diagnosisIds = new Set(caseDefinition.differential.map((diagnosis) => diagnosis.id));
  const assetIds = new Set(caseDefinition.assets.map((asset) => asset.id));

  if (actionIds.size !== allActionIds.length) {
    issues.push({ path: "actions", message: "Action IDs must be unique within a case." });
  }
  if (!caseDefinition.actions.length) {
    issues.push({ path: "actions", message: "A case needs at least one action." });
  }

  for (const field of ["id", "slug", "title", "setting", "intro"] as const) {
    if (!caseDefinition[field]?.trim()) {
      issues.push({ path: field, message: `${field} is required.` });
    }
  }
  if (!caseDefinition.specialty.length) {
    issues.push({ path: "specialty", message: "List at least one specialty." });
  }
  if (!caseDefinition.patient.name.trim()) {
    issues.push({ path: "patient.name", message: "The patient needs a name." });
  }

  if (caseDefinition.intro.trim().split(/\s+/).length > 40) {
    issues.push({ path: "intro", message: "Intro must be 40 words or fewer." });
  }

  if (!caseDefinition.vitalsTimeline.length) {
    issues.push({ path: "vitalsTimeline", message: "Add the arrival vital signs (minute 0)." });
  } else if (caseDefinition.vitalsTimeline[0]?.tMinute !== 0) {
    issues.push({ path: "vitalsTimeline", message: "The first vitals snapshot must be minute 0." });
  }
  for (const snapshot of caseDefinition.vitalsTimeline) {
    if (!/^\d{2,3}\/\d{2,3}/.test(snapshot.bp.trim())) {
      issues.push({
        path: `vitalsTimeline.${snapshot.tMinute}.bp`,
        message: "Blood pressure must start with systolic/diastolic, e.g. 118/76.",
      });
    }
  }

  if (diagnosisIds.size !== caseDefinition.differential.length) {
    issues.push({ path: "differential", message: "Differential IDs must be unique." });
  }

  for (const tier of REQUIRED_CLUE_TIERS) {
    if (!caseDefinition.actions.some((action) => action.clueTier === tier)) {
      issues.push({ path: "actions", message: `Missing a ${tier} clue.` });
    }
  }

  const correct = caseDefinition.differential.filter((diagnosis) => diagnosis.isCorrect);
  if (correct.length !== 1) {
    issues.push({ path: "differential", message: "Exactly one diagnosis must be correct." });
  }

  const tempting = caseDefinition.differential.filter((diagnosis) => diagnosis.isTempting);
  if (tempting.length !== 1) {
    issues.push({ path: "differential", message: "Exactly one diagnosis must be tempting." });
  }

  if (!diagnosisIds.has(caseDefinition.solution.diagnosisId)) {
    issues.push({
      path: "solution.diagnosisId",
      message: "Solution diagnosis is not on the differential.",
    });
  } else if (!correct.some((diagnosis) => diagnosis.id === caseDefinition.solution.diagnosisId)) {
    issues.push({
      path: "solution.diagnosisId",
      message: "Solution diagnosis is not marked correct.",
    });
  }

  const earliestLoss = Math.min(
    ...caseDefinition.deteriorationRules.map((rule) => rule.lossAtMinute ?? Infinity),
  );
  const reachableKeyClues = caseDefinition.actions.filter(
    (action) => action.isKeyClue && action.timeCostMin <= earliestLoss,
  );
  if (!reachableKeyClues.length) {
    issues.push({
      path: "actions",
      message: "At least one reachable action must expose a key clue.",
    });
  }

  const ruleIds = new Set(caseDefinition.deteriorationRules.map((rule) => rule.id));

  function checkResult(path: string, result: CaseActionResult): void {
    if (result.assetId && !assetIds.has(result.assetId)) {
      issues.push({
        path: `${path}.assetId`,
        message: `Referenced asset ${result.assetId} is not in the case manifest.`,
      });
    }
    if (result.ecg && !ECG_PRESETS.includes(result.ecg.preset)) {
      issues.push({ path: `${path}.ecg`, message: `Unknown ECG preset ${result.ecg.preset}.` });
    }
    if (result.type === "image" && !result.assetId) {
      issues.push({ path, message: "Image results need an asset to display." });
    }
    if (result.type === "ecg" && !result.assetId && !result.ecg) {
      issues.push({ path, message: "ECG results need a generated tracing or an asset." });
    }
    if (result.type === "lab_table" && !result.labs?.length) {
      issues.push({ path, message: "Lab results need at least one row." });
    }
  }

  // Tests and examinations the case leaves blank are read from this profile.
  const conditions = caseDefinition.clinicalProfile?.conditions ?? [];
  if (conditions.length === 0) {
    issues.push({
      path: "clinicalProfile",
      message: "The clinical profile needs at least one condition.",
    });
  }
  for (const { id } of conditions) {
    if (!isConditionId(id)) {
      issues.push({ path: "clinicalProfile", message: `Unknown clinical condition ${id}.` });
    }
  }

  for (const action of caseDefinition.actions) {
    const kind = workbenchKind(action.category);
    if (kind && catalogueEntry(action.entry)?.kind !== kind) {
      issues.push({
        path: `actions.${action.id}.entry`,
        message: `Action ${action.id} is not filed under the shared catalogue.`,
      });
    }
    if (!CLUE_TIERS.includes(action.clueTier)) {
      issues.push({ path: `actions.${action.id}.clueTier`, message: "Unknown clue tier." });
    }
    checkResult(`actions.${action.id}.result`, action.result);
    action.variants?.forEach((variant, index) => {
      const path = `actions.${action.id}.variants.${index}`;
      checkResult(`${path}.result`, { ...action.result, ...variant.result });
      for (const id of [
        ...(variant.when.afterActions ?? []),
        ...(variant.when.notAfterActions ?? []),
      ]) {
        if (!actionIds.has(id) || id === action.id) {
          issues.push({ path: `${path}.when`, message: `Condition action ${id} is not valid.` });
        }
      }
      for (const id of variant.when.afterDeterioration ?? []) {
        if (!ruleIds.has(id)) {
          issues.push({
            path: `${path}.when`,
            message: `Condition deterioration rule ${id} does not exist.`,
          });
        }
      }
    });
    for (const diagnosisId of [...action.supports, ...action.against]) {
      if (!diagnosisIds.has(diagnosisId)) {
        issues.push({
          path: `actions.${action.id}`,
          message: `Referenced diagnosis ${diagnosisId} is not on the differential.`,
        });
      }
    }
    for (const requiredId of [
      ...(action.safeWhen?.anyActionIds ?? []),
      ...(action.safeWhen?.allActionIds ?? []),
      ...(action.safeWhen?.supportingActionThreshold?.actionIds ?? []),
    ]) {
      if (!actionIds.has(requiredId)) {
        issues.push({
          path: `actions.${action.id}.safeWhen`,
          message: `Safety prerequisite ${requiredId} is not a valid action.`,
        });
      }
    }
    const threshold = action.safeWhen?.supportingActionThreshold;
    if (
      threshold &&
      (threshold.minimumCompleted < 1 || threshold.minimumCompleted > threshold.actionIds.length)
    ) {
      issues.push({
        path: `actions.${action.id}.safeWhen.supportingActionThreshold`,
        message: "Supporting-action threshold must be reachable.",
      });
    }
  }

  const deteriorationRuleIds = caseDefinition.deteriorationRules.map((rule) => rule.id);
  if (new Set(deteriorationRuleIds).size !== deteriorationRuleIds.length) {
    issues.push({
      path: "deteriorationRules",
      message: "Deterioration rule IDs must be unique within a case.",
    });
  }
  for (const rule of caseDefinition.deteriorationRules) {
    if (!actionIds.has(rule.action)) {
      issues.push({
        path: `deteriorationRules.${rule.id}.action`,
        message: `Deterioration rule references unknown action ${rule.action}.`,
      });
    }
  }

  for (const treatmentId of caseDefinition.solution.keyTreatment) {
    const treatment = caseDefinition.actions.find((action) => action.id === treatmentId);
    if (!treatment || treatment.category !== "treat") {
      issues.push({
        path: "solution.keyTreatment",
        message: `Key treatment ${treatmentId} is not a valid treatment action.`,
      });
    }
  }

  for (const action of caseDefinition.actions) {
    if (action.harmful && !caseDefinition.solution.harmfulActionDebrief[action.id]?.trim()) {
      issues.push({
        path: `solution.harmfulActionDebrief.${action.id}`,
        message: `Harmful action ${action.id} needs a debrief explanation.`,
      });
    }
  }

  if (caseDefinition.hints.length !== 3) {
    issues.push({ path: "hints", message: "Exactly three hints are required." });
  }
  caseDefinition.hints.forEach((hint, index) => {
    if (hint.tier !== index + 1 || hint.cost < 0) {
      issues.push({
        path: `hints.${index}`,
        message: "Hints must use tiers 1, 2, and 3 in order with non-negative costs.",
      });
    }
    if (!hint.text.trim()) {
      issues.push({ path: `hints.${index}`, message: "Hint text is empty." });
    }
  });

  if (caseDefinition.solution.teachingPoints.length !== 3) {
    issues.push({
      path: "solution.teachingPoints",
      message: "Exactly three teaching points are required.",
    });
  }
  if (!caseDefinition.solution.keyTreatment.length) {
    issues.push({ path: "solution.keyTreatment", message: "Name at least one key treatment." });
  }

  const { scoring } = caseDefinition;
  if (
    scoring.base <= 0 ||
    scoring.perMinutePenalty > 0 ||
    scoring.perUnnecessaryTest > 0 ||
    scoring.perHarmfulAction > 0 ||
    scoring.incorrectDiagnosisPenalty > 0 ||
    scoring.perMissedKeyTreatment > 0 ||
    scoring.bonusKeyClueFoundEarly < 0
  ) {
    issues.push({
      path: "scoring",
      message: "Score bonuses and penalties have invalid signs.",
    });
  }

  const assetFilenames = new Set<string>();
  for (const asset of caseDefinition.assets) {
    if (assetFilenames.has(asset.filename)) {
      issues.push({
        path: `assets.${asset.id}.filename`,
        message: "Asset filenames must be unique per case.",
      });
    }
    assetFilenames.add(asset.filename);
  }

  return issues;
}

export function validateCaseBank(caseBank: readonly MedicalCase[]): CaseValidationIssue[] {
  const issues: CaseValidationIssue[] = [];
  const ids = new Set<string>();
  const slugs = new Set<string>();

  for (const caseDefinition of caseBank) {
    if (ids.has(caseDefinition.id)) {
      issues.push({ path: caseDefinition.id, message: "Case IDs must be unique." });
    }
    if (slugs.has(caseDefinition.slug)) {
      issues.push({ path: caseDefinition.slug, message: "Case slugs must be unique." });
    }
    ids.add(caseDefinition.id);
    slugs.add(caseDefinition.slug);
    issues.push(
      ...validateCase(caseDefinition).map((issue) => ({
        ...issue,
        path: `${caseDefinition.slug}.${issue.path}`,
      })),
    );
  }

  return issues;
}

export function assetManifestFor(caseDefinition: MedicalCase): readonly CaseAsset[] {
  return caseDefinition.assets;
}
