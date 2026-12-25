import { useMemo, useState } from "react";
import { PenLine, Search } from "lucide-react";
import {
  CATALOGUE,
  appliesToPatient,
  entryName,
  workbenchKind,
  type CatalogueEntry,
} from "@/features/case-challenge/catalogue/index";
import { resultText } from "@/features/case-challenge/live-results";
import { CONDITIONS, isConditionId } from "@/features/case-challenge/results/conditions";
import { isLowValueTest } from "@/features/case-challenge/results/relevance";
import { resolveEntry } from "@/features/case-challenge/results/resolve";
import type {
  ActionCategory,
  CaseActionResult,
  MedicalCase,
} from "@/features/case-challenge/schema";
import { entryActions } from "@/features/case-challenge/workbench";
import { describeCondition, initialVitals } from "../case-analysis";
import { Button, Disclosure, Panel, PanelHeading, Tag } from "./studio-ui";

/** Every row and word of a generated result, on one line. */
function oneLine(result: CaseActionResult): string {
  const rows = result.labs?.map(({ test, result: value }) => `${test} ${value}`).join(" · ");
  return rows || resultText(result);
}

interface UnwrittenEntry {
  entry: CatalogueEntry;
  result: CaseActionResult;
  lowYield: boolean;
}

function unwrittenEntries(definition: MedicalCase, category: ActionCategory): UnwrittenEntry[] {
  const kind = workbenchKind(category);
  const vitals = initialVitals(definition);
  if (!kind || kind === "history" || !vitals) return [];
  const moment = { vitals, appliedDeteriorationRuleIds: [], completed: new Set<string>() };
  return CATALOGUE[kind]
    .filter(
      (entry) =>
        appliesToPatient(entry, definition.patient) &&
        entryActions(definition, entry.id).length === 0,
    )
    .map((entry) => ({
      entry,
      result: resolveEntry(entry, definition, moment),
      lowYield: entry.kind === "investigation" && isLowValueTest(entry, definition),
    }));
}

/** The conditions behind the results, for a reviewer who cannot edit them here. */
function ProfileSummary({ definition }: { definition: MedicalCase }) {
  const conditions = definition.clinicalProfile?.conditions ?? [];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[13px]">
      <span className="font-bold">Clinical profile:</span>
      {conditions.length === 0 && <span className="text-muted-foreground">none chosen</span>}
      {conditions.map(({ id, when }) => (
        <Tag key={id} tone="accent">
          {isConditionId(id) ? CONDITIONS[id].label : id}
          {when && ` (once ${describeCondition(definition, when).join(" and ")})`}
        </Tag>
      ))}
    </div>
  );
}

/**
 * What students see for the tests and examinations this case leaves blank, as
 * the patient is on arrival. A clinician reads through it; an author can take
 * any of them over.
 */
export function UnwrittenResults({
  definition,
  category,
  onWrite,
}: {
  definition: MedicalCase;
  category: ActionCategory;
  /** Take a result over, starting from the generated one. Absent when reviewing. */
  onWrite?: ((entryId: string, result: CaseActionResult) => void) | undefined;
}) {
  const [query, setQuery] = useState("");
  const entries = useMemo(() => unwrittenEntries(definition, category), [definition, category]);
  if (entries.length === 0) return null;
  const text = query.trim().toLowerCase();
  const shown = entries.filter(({ entry, result }) =>
    `${entryName(entry)} ${oneLine(result)}`.toLowerCase().includes(text),
  );
  const noun = category === "test" ? "tests" : "examinations";

  return (
    <Panel id="studio-unwritten">
      <PanelHeading
        level={3}
        title="What students see for the rest"
        description={`Students can choose any of these ${noun} too. Results come from the clinical profile and the patient's observations, shown here as on arrival. Check they fit the case.`}
        aside={<Tag>{entries.length} not written</Tag>}
      />
      {!onWrite && <ProfileSummary definition={definition} />}
      <Disclosure
        title={category === "test" ? "Read the generated results" : "Read the generated findings"}
        summary="Written for you, not by a clinician"
      >
        <label className="relative mb-3 block">
          <span className="sr-only">Find a generated result</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Find one of these ${noun}…`}
            className="w-full rounded-full border border-border bg-card py-2.5 pl-9 pr-4 text-sm font-semibold outline-none focus:border-[#7c63e0] focus:ring-2 focus:ring-[#7c63e0]/25"
          />
        </label>
        <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto">
          {shown.map(({ entry, result, lowYield }) => (
            <li key={entry.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
              <div className="min-w-[min(100%,16rem)] flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                  {entryName(entry)}
                  {lowYield && <Tag tone="warn">Low yield: costs points</Tag>}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {oneLine(result)}
                </p>
              </div>
              {onWrite && (
                <Button size="sm" onClick={() => onWrite(entry.id, result)}>
                  <PenLine aria-hidden className="size-3.5" /> Write my own
                </Button>
              )}
            </li>
          ))}
          {shown.length === 0 && (
            <li className="py-6 text-center text-sm text-muted-foreground">Nothing matches.</li>
          )}
        </ul>
      </Disclosure>
    </Panel>
  );
}
