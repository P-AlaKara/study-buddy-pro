import {
  EXAM_COMPONENTS,
  EXAM_SYSTEMS,
  HISTORY_DOMAINS,
  HISTORY_GROUPS,
  INVESTIGATIONS,
  INVESTIGATION_CATEGORIES,
  type CatalogueEntry,
} from "./catalogue/index.js";
import { layoutFor } from "./catalogue/specialties.js";
import type { MedicalCase } from "./schema.js";
import { entryActions, unfiledItems, workbenchItem, type WorkbenchItem } from "./workbench.js";

/*
 * What each workbench shows for a case, in order: the shared catalogue as the
 * case's specialties arrange it.
 */

export interface WorkbenchSection {
  id: string;
  label: string;
  items: WorkbenchItem[];
}

/** An investigation category, divided under headings. */
export interface TestCategory {
  id: string;
  label: string;
  sections: WorkbenchSection[];
}

export interface WorkbenchLayout {
  history: WorkbenchSection[];
  examination: WorkbenchSection[];
  investigation: TestCategory[];
}

const OTHER = { id: "unfiled", label: "Other" };

export function workbenchLayout(caseDefinition: MedicalCase): WorkbenchLayout {
  const layout = layoutFor(caseDefinition.specialty, caseDefinition.patient);
  const toItems = (entries: readonly CatalogueEntry[]) =>
    entries.flatMap((entry) => workbenchItem(caseDefinition, entry.id) ?? []);
  // A finding filed outside the specialty's usual layout must stay reachable.
  const offered = (listed: boolean, entry: CatalogueEntry) =>
    listed || entryActions(caseDefinition, entry.id).length > 0;
  const others = (kind: WorkbenchItem["kind"]): WorkbenchSection[] => {
    const items = unfiledItems(caseDefinition, kind);
    return items.length > 0 ? [{ ...OTHER, items }] : [];
  };

  const history = HISTORY_GROUPS.map(({ id, label }) => ({
    id,
    label,
    items: toItems(
      HISTORY_DOMAINS.filter(
        (domain) => domain.group === id && offered(layout.history.includes(domain.id), domain),
      ),
    ),
  }));

  const systemOrder = [...new Set([...layout.systems, ...EXAM_SYSTEMS.map(({ id }) => id)])];
  const examination = systemOrder.flatMap((id) => {
    const system = EXAM_SYSTEMS.find((candidate) => candidate.id === id);
    if (!system) return [];
    const components = EXAM_COMPONENTS.filter(
      (component) => component.system === id && offered(layout.systems.includes(id), component),
    );
    return [{ id, label: system.label, items: toItems(components) }];
  });

  const investigation = layout.investigations.flatMap((id) => {
    const category = INVESTIGATION_CATEGORIES.find((candidate) => candidate.id === id);
    if (!category) return [];
    const tests = INVESTIGATIONS.filter((test) => test.category === id);
    const headings = [...new Set(tests.map((test) => test.section))];
    return [
      {
        id: category.id as string,
        label: category.label,
        sections: headings.map((heading) => ({
          id: heading,
          label: heading,
          items: toItems(tests.filter((test) => test.section === heading)),
        })),
      },
    ];
  });
  const otherTests = others("investigation");

  return {
    history: [...history, ...others("history")].filter((group) => group.items.length > 0),
    examination: [...examination, ...others("examination")].filter(
      (system) => system.items.length > 0,
    ),
    investigation:
      otherTests.length > 0
        ? [...investigation, { ...OTHER, id: "unfiled", sections: otherTests }]
        : investigation,
  };
}
