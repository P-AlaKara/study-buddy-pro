import {
  CATALOGUE,
  EXAM_SYSTEMS,
  HISTORY_DOMAINS,
  INVESTIGATION_CATEGORIES,
  catalogueEntry,
  entryName,
  workbenchKind,
  type CatalogueEntry,
} from "@/features/case-challenge/catalogue/index";
import type { ActionCategory, CaseAction } from "@/features/case-challenge/schema";
import { TREATMENT_HEADINGS, UNFILED } from "./vocabulary";

/*
 * Where an action sits. History, examinations and tests are filed under the
 * shared catalogue that students choose from (`CaseAction.entry`); treatments
 * are grouped under a heading the author types.
 */

/** The heading a catalogue entry is listed under in the studio. */
function entryHeading(entry: CatalogueEntry): string {
  switch (entry.kind) {
    case "history":
      return entry.label;
    case "examination":
      return EXAM_SYSTEMS.find(({ id }) => id === entry.system)?.label ?? entry.label;
    default:
      return INVESTIGATION_CATEGORIES.find(({ id }) => id === entry.category)?.label ?? entry.label;
  }
}

export function isFiled(action: CaseAction): boolean {
  const entry = catalogueEntry(action.entry);
  return Boolean(entry) && entry?.kind === workbenchKind(action.category);
}

/** The heading an action is listed under. */
export function actionHeading(action: CaseAction): string {
  if (action.category === "treat") return action.group?.trim() || UNFILED;
  const entry = isFiled(action) ? catalogueEntry(action.entry) : undefined;
  return entry ? entryHeading(entry) : UNFILED;
}

/** Headings in the order the studio lists them. */
export function headingsFor(category: ActionCategory): readonly string[] {
  switch (category) {
    case "ask":
      return HISTORY_DOMAINS.map(({ label }) => label);
    case "examine":
      return EXAM_SYSTEMS.map(({ label }) => label);
    case "test":
      return INVESTIGATION_CATEGORIES.map(({ label }) => label);
    default:
      return TREATMENT_HEADINGS;
  }
}

export interface EntryGroup {
  label: string;
  entries: CatalogueEntry[];
}

/** The catalogue entries an action of this category can be filed under. */
export function entryGroups(category: ActionCategory): EntryGroup[] {
  const kind = workbenchKind(category);
  if (!kind) return [];
  const groups = new Map<string, CatalogueEntry[]>();
  for (const entry of CATALOGUE[kind]) {
    const label = entry.kind === "history" ? "" : entryHeading(entry);
    groups.set(label, [...(groups.get(label) ?? []), entry]);
  }
  return [...groups].map(([label, entries]) => ({ label, entries }));
}

/** Entries offered as a starting point in an empty step. */
export const STARTING_ENTRIES: Record<ActionCategory, readonly string[]> = {
  ask: ["hx.presenting_illness", "hx.associated_symptoms", "hx.medical", "hx.drugs"],
  examine: [
    "ex.general.appearance",
    "ex.cardiovascular.auscultation",
    "ex.respiratory.auscultation",
  ],
  test: ["ix.fbc", "ix.ecg", "ix.cxr"],
  treat: [],
};

/**
 * File an action under a catalogue entry. Time and cost follow the entry (they
 * are the same in every case), and an unnamed action takes the entry's name.
 */
export function fileUnder(action: CaseAction, entryId: string): CaseAction {
  const entry = catalogueEntry(entryId);
  if (!entry) return action;
  const { group: _group, ...rest } = action;
  return {
    ...rest,
    entry: entry.id,
    label: action.label.trim() ? action.label : entryName(entry),
    timeCostMin: entry.minutes,
    moneyCost: entry.cost,
    riskNote: "",
  };
}
