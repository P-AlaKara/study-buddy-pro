import type { ActionCategory, CasePatient } from "../schema.js";
import { EXAM_COMPONENTS, EXAM_SYSTEMS } from "./examination.js";
import { HISTORY_DOMAINS, HISTORY_GROUPS } from "./history.js";
import { ECG_ID, INVESTIGATIONS, INVESTIGATION_CATEGORIES } from "./investigations.js";
import type { CatalogueEntry, Investigation, WorkbenchKind } from "./types.js";

export * from "./types.js";
export {
  ECG_ID,
  EXAM_COMPONENTS,
  EXAM_SYSTEMS,
  HISTORY_DOMAINS,
  HISTORY_GROUPS,
  INVESTIGATIONS,
  INVESTIGATION_CATEGORIES,
};

/** Engine category ↔ the workbench that offers it. Treatments have no catalogue. */
export const KIND_CATEGORY: Readonly<Record<WorkbenchKind, ActionCategory>> = {
  history: "ask",
  examination: "examine",
  investigation: "test",
};

export function workbenchKind(category: ActionCategory): WorkbenchKind | null {
  switch (category) {
    case "ask":
      return "history";
    case "examine":
      return "examination";
    case "test":
      return "investigation";
    default:
      return null;
  }
}

export const CATALOGUE: Readonly<Record<WorkbenchKind, readonly CatalogueEntry[]>> = {
  history: HISTORY_DOMAINS,
  examination: EXAM_COMPONENTS,
  investigation: INVESTIGATIONS,
};

export const CATALOGUE_ENTRIES: readonly CatalogueEntry[] = Object.values(CATALOGUE).flat();

const BY_ID: ReadonlyMap<string, CatalogueEntry> = new Map(
  CATALOGUE_ENTRIES.map((entry) => [entry.id, entry]),
);

export function catalogueEntry(id: string | undefined): CatalogueEntry | undefined {
  return id === undefined ? undefined : BY_ID.get(id);
}

const LABEL_COUNTS = new Map<string, number>();
for (const { label } of CATALOGUE_ENTRIES) {
  LABEL_COUNTS.set(label, (LABEL_COUNTS.get(label) ?? 0) + 1);
}

/** An entry's name away from its workbench: "Respiratory auscultation", not "Auscultation". */
export function entryName(entry: CatalogueEntry): string {
  if (entry.kind !== "examination" || (LABEL_COUNTS.get(entry.label) ?? 0) < 2) return entry.label;
  const system = EXAM_SYSTEMS.find(({ id }) => id === entry.system)?.label;
  return system ? `${system} ${entry.label.toLowerCase()}` : entry.label;
}

/** Whether an entry can apply to this patient at all. */
export function appliesToPatient(
  entry: CatalogueEntry,
  patient: Pick<CasePatient, "age" | "sex">,
): boolean {
  const limits = entry.appliesTo;
  if (!limits) return true;
  const sex = patient.sex.trim().toLowerCase();
  if (limits.sex && sex && !sex.startsWith(limits.sex.charAt(0))) return false;
  if (limits.minAge !== undefined && patient.age < limits.minAge) return false;
  return limits.maxAge === undefined || patient.age <= limits.maxAge;
}

const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/β/g, "b")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

interface SearchRow {
  entry: Investigation;
  label: string;
  names: string[];
  words: string[];
}

const SEARCH_ROWS: readonly SearchRow[] = INVESTIGATIONS.map((entry) => {
  const names = [entry.label, ...entry.aliases].map(normalise);
  return {
    entry,
    label: normalise(entry.label),
    names,
    words: normalise([entry.label, ...entry.aliases, entry.detail, entry.section].join(" ")).split(
      " ",
    ),
  };
});

/**
 * Investigations matching a search, best match first: the name or abbreviation
 * itself, then names that start with it, then any test containing every word.
 */
export function searchInvestigations(query: string): Investigation[] {
  const text = normalise(query);
  if (!text) return [];
  const terms = text.split(" ");
  const joined = text.replaceAll(" ", "");
  const ranked: Array<{ entry: Investigation; rank: number }> = [];
  for (const { entry, label, names, words } of SEARCH_ROWS) {
    const exact = names.some((name) => name === text || name.replaceAll(" ", "") === joined);
    const rank = exact
      ? 0
      : label.startsWith(text)
        ? 1
        : names.some((name) => name.startsWith(text))
          ? 2
          : terms.every((term) => words.some((word) => word.startsWith(term)))
            ? 3
            : -1;
    if (rank >= 0) ranked.push({ entry, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);
}
