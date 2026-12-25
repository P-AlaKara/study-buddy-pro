import {
  CATALOGUE,
  CATALOGUE_ENTRIES,
  EXAM_SYSTEMS,
  KIND_CATEGORY,
  appliesToPatient,
  catalogueEntry,
  entryName,
  type CatalogueEntry,
  type WorkbenchKind,
} from "./catalogue/index.js";
import type { ActionCategory, CaseAction, ClinicalFinding, MedicalCase } from "./schema.js";

/*
 * Joins a case to the shared catalogue. Students choose catalogue entries; the
 * case's own actions sit behind them. Nothing exported for display says whether
 * the case has written an entry.
 */

/** One choice in a workbench. */
export interface WorkbenchItem {
  /** The catalogue entry id, or the action id for an action filed nowhere. */
  id: string;
  kind: WorkbenchKind;
  /** As listed inside its workbench. */
  label: string;
  /** As written anywhere else. */
  name: string;
  detail: string;
  minutes: number;
  cost: number;
  /** Null for a case action with no catalogue entry (listed under "Other"). */
  entry: CatalogueEntry | null;
}

/** A catalogue entry as an engine action, for entries the case leaves blank. */
function catalogueAction(entry: CatalogueEntry): CaseAction {
  return {
    id: entry.id,
    entry: entry.id,
    category: KIND_CATEGORY[entry.kind],
    label: entryName(entry),
    timeCostMin: entry.minutes,
    moneyCost: entry.cost,
    riskNote: entry.detail,
    result: { type: "text", content: "" },
    clueTier: "none",
    supports: [],
    against: [],
    triggersEvent: "",
  };
}

const CATALOGUE_ACTIONS: ReadonlyMap<string, CaseAction> = new Map(
  CATALOGUE_ENTRIES.map((entry) => [entry.id, catalogueAction(entry)]),
);

interface CaseIndex {
  actions: ReadonlyMap<string, CaseAction>;
  byEntry: ReadonlyMap<string, CaseAction[]>;
  unfiled: CaseAction[];
}

const indexes = new WeakMap<readonly CaseAction[], CaseIndex>();

function caseIndex({ actions }: Pick<MedicalCase, "actions">): CaseIndex {
  const cached = indexes.get(actions);
  if (cached) return cached;
  const byEntry = new Map<string, CaseAction[]>();
  const unfiled: CaseAction[] = [];
  for (const action of actions) {
    if (action.category === "treat") continue;
    const entry = catalogueEntry(action.entry);
    if (entry && KIND_CATEGORY[entry.kind] === action.category) {
      byEntry.set(entry.id, [...(byEntry.get(entry.id) ?? []), action]);
    } else {
      unfiled.push(action);
    }
  }
  const index: CaseIndex = {
    actions: new Map([
      ...CATALOGUE_ACTIONS,
      ...actions.map((action) => [action.id, action] as const),
    ]),
    byEntry,
    unfiled,
  };
  indexes.set(actions, index);
  return index;
}

/**
 * The diagnoses a student can choose from, alphabetically. Authors tend to
 * write the correct one first, so the case's own order would give it away.
 */
export function diagnosisChoices({
  differential,
}: Pick<MedicalCase, "differential">): MedicalCase["differential"] {
  return [...differential].sort((a, b) =>
    a.label.localeCompare(b.label, "en", { sensitivity: "base" }),
  );
}

/** Every action that can appear in an encounter: the case's own and the catalogue's. */
export function actionIndex(
  caseDefinition: Pick<MedicalCase, "actions">,
): ReadonlyMap<string, CaseAction> {
  return caseIndex(caseDefinition).actions;
}

/** The case's own actions filed under an entry. Empty when the case leaves it blank. */
export function entryActions(
  caseDefinition: Pick<MedicalCase, "actions">,
  entryId: string,
): readonly CaseAction[] {
  return caseIndex(caseDefinition).byEntry.get(entryId) ?? [];
}

const entryItem = (entry: CatalogueEntry): WorkbenchItem => ({
  id: entry.id,
  kind: entry.kind,
  label: entry.label,
  name: entryName(entry),
  detail: entry.detail,
  minutes: entry.minutes,
  cost: entry.cost,
  entry,
});

const ENTRY_ITEMS: ReadonlyMap<string, WorkbenchItem> = new Map(
  CATALOGUE_ENTRIES.map((entry) => [entry.id, entryItem(entry)]),
);

const CATEGORY_KIND: Partial<Record<ActionCategory, WorkbenchKind>> = {
  ask: "history",
  examine: "examination",
  test: "investigation",
};

const unfiledItem = (action: CaseAction): WorkbenchItem => ({
  id: action.id,
  kind: CATEGORY_KIND[action.category] ?? "investigation",
  label: action.label,
  name: action.label,
  detail: action.riskNote,
  minutes: action.timeCostMin,
  cost: action.moneyCost,
  entry: null,
});

/** One workbench choice by id, or undefined when the case has no such choice. */
export function workbenchItem(
  caseDefinition: Pick<MedicalCase, "actions">,
  id: string,
): WorkbenchItem | undefined {
  const item = ENTRY_ITEMS.get(id);
  if (item) return item;
  const action = caseIndex(caseDefinition).unfiled.find((candidate) => candidate.id === id);
  return action && unfiledItem(action);
}

/** Case actions with no catalogue entry, shown under "Other". */
export function unfiledItems(
  caseDefinition: Pick<MedicalCase, "actions">,
  kind: WorkbenchKind,
): WorkbenchItem[] {
  return caseIndex(caseDefinition)
    .unfiled.filter((action) => action.category === KIND_CATEGORY[kind])
    .map(unfiledItem);
}

type Progress = ReadonlyArray<{ actionId: string; entryId?: string | undefined }>;

/** The ids of every choice already made. */
export function doneItemIds(
  completedActions: Progress,
  caseDefinition: Pick<MedicalCase, "actions">,
): ReadonlySet<string> {
  const { byEntry } = caseIndex(caseDefinition);
  const done = new Set<string>();
  for (const { actionId, entryId } of completedActions) {
    done.add(actionId);
    if (entryId) done.add(entryId);
  }
  // Saves from before the workbenches name only the action.
  for (const [entryId, actions] of byEntry) {
    if (actions.every((action) => done.has(action.id))) done.add(entryId);
  }
  return done;
}

/** How many choices have been made in a workbench. Never says how many matter. */
export function countDone(
  completedActions: Progress,
  caseDefinition: Pick<MedicalCase, "actions">,
  kind: WorkbenchKind,
): number {
  const done = doneItemIds(completedActions, caseDefinition);
  return (
    CATALOGUE[kind].filter((entry) => done.has(entry.id)).length +
    unfiledItems(caseDefinition, kind).filter((item) => done.has(item.id)).length
  );
}

/** Choices carried out together: they start and finish at the same time. */
export interface PlannedStep {
  itemIds: string[];
  minutes: number;
  cost: number;
}

const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

/**
 * How a set of choices uses the clock.
 *
 * - History: one topic after another.
 * - Examination: each system in turn; a whole system is quicker than its parts.
 * - Investigations: bedside tests first (quickest first), then every blood
 *   sample in one wait, then each scan or procedure (quickest first).
 *
 * A choice that cannot apply to this patient takes no time and costs nothing.
 */
export function planSteps(
  caseDefinition: Pick<MedicalCase, "actions" | "patient">,
  ids: readonly string[],
): PlannedStep[] {
  const items = [...new Set(ids)].flatMap((id) => {
    const item = workbenchItem(caseDefinition, id);
    if (!item) return [];
    const applies = !item.entry || appliesToPatient(item.entry, caseDefinition.patient);
    return [applies ? item : { ...item, minutes: 0, cost: 0 }];
  });
  const single = (item: WorkbenchItem): PlannedStep => ({
    itemIds: [item.id],
    minutes: item.minutes,
    cost: item.cost,
  });
  const together = (group: WorkbenchItem[], minutes: number): PlannedStep[] =>
    group.length === 0
      ? []
      : [
          {
            itemIds: group.map((item) => item.id),
            minutes,
            cost: total(group.map((item) => item.cost)),
          },
        ];
  const quickestFirst = (a: WorkbenchItem, b: WorkbenchItem) => a.minutes - b.minutes;

  const ofKind = (kind: WorkbenchKind) => items.filter((item) => item.kind === kind);
  const examinations = ofKind("examination");
  const tests = ofKind("investigation").map((item) => ({
    item,
    run: item.entry?.kind === "investigation" ? item.entry.run : ("sequential" as const),
  }));
  const run = (how: "bedside" | "blood" | "sequential") =>
    tests.filter((test) => test.run === how).map((test) => test.item);
  const samples = run("blood");

  return [
    ...ofKind("history").map(single),
    ...EXAM_SYSTEMS.flatMap((system) => {
      const parts = examinations.filter(
        (item) => item.entry?.kind === "examination" && item.entry.system === system.id,
      );
      const minutes = total(parts.map((item) => item.minutes));
      return together(parts, Math.min(minutes, system.fullMinutes));
    }),
    ...examinations.filter((item) => !item.entry).map(single),
    ...run("bedside").sort(quickestFirst).map(single),
    ...together(samples, Math.max(0, ...samples.map((item) => item.minutes))),
    ...run("sequential").sort(quickestFirst).map(single),
  ];
}

/** Time and money for a set of choices, shown before they are confirmed. */
export function planTotals(steps: readonly PlannedStep[]): { minutes: number; cost: number } {
  return {
    minutes: total(steps.map((step) => step.minutes)),
    cost: total(steps.map((step) => step.cost)),
  };
}

const sameLabel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The findings to show for a choice: what was found, then the parts of a full
 * history the case says nothing about.
 */
export function mergeFindings(
  entry: CatalogueEntry | undefined,
  findings: readonly ClinicalFinding[],
): ClinicalFinding[] {
  if (entry?.kind !== "history") return [...findings];
  const missing = entry.fields.filter(
    (field) => !findings.some((finding) => sameLabel(finding.label, field)),
  );
  return [
    ...findings,
    ...missing.map((label) => ({ label, value: "", status: "undocumented" as const })),
  ];
}
