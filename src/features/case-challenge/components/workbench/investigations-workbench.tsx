import { useDeferredValue, useId, useMemo, useRef } from "react";
import { Check, Search, X } from "lucide-react";
import { searchInvestigations } from "../../catalogue/index.js";
import type { MedicalCase } from "../../schema.js";
import type { WorkbenchSection } from "../../workbench-layout.js";
import { planSteps, planTotals, type WorkbenchItem } from "../../workbench.js";
import { WorkbenchRail } from "./workbench-rail.js";
import { minutesLabel, type WorkbenchProps } from "./workbench-view.js";

/**
 * The whole investigation bank, by category or by search. Tests are ticked and
 * ordered together, with the total time and cost shown first.
 */
export function InvestigationsWorkbench({
  caseDefinition,
  layout,
  view,
  onView,
  done,
  busy,
  onPerform,
  onSearchFocus,
}: WorkbenchProps & {
  caseDefinition: MedicalCase;
  /** Phones: give the results the whole sheet while the keyboard is up. */
  onSearchFocus: () => void;
}) {
  const panelId = useId();
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const query = useDeferredValue(view.query.trim());
  const category =
    layout.investigation.find((candidate) => candidate.id === view.categoryId) ??
    layout.investigation[0];

  const matches = useMemo<WorkbenchItem[]>(() => {
    if (!query) return [];
    const offered = new Map(
      layout.investigation.flatMap(({ sections }) =>
        sections.flatMap(({ items }) => items.map((item) => [item.id, item] as const)),
      ),
    );
    const found = searchInvestigations(query).flatMap((entry) => offered.get(entry.id) ?? []);
    const unfiled = [...offered.values()].filter(
      (item) => !item.entry && item.label.toLowerCase().includes(query.toLowerCase()),
    );
    return [...found, ...unfiled];
  }, [layout, query]);

  const sections: WorkbenchSection[] = query
    ? [
        {
          id: "results",
          label: `${matches.length} ${matches.length === 1 ? "test" : "tests"} found`,
          items: matches,
        },
      ]
    : (category?.sections ?? []);

  const selected = view.selected.filter((id) => !done.has(id));
  const totals = planTotals(planSteps(caseDefinition, selected));
  const isSelected = new Set(selected);
  /** The order buttons go once nothing is ticked: hand the keyboard back to the list. */
  const focusList = () => panelRef.current?.focus({ preventScroll: true });
  const toggle = (id: string) =>
    onView({
      selected: isSelected.has(id) ? selected.filter((item) => item !== id) : [...selected, id],
    });

  return (
    <div className="case-wb">
      <div className="case-wb-search">
        <label htmlFor={searchId} className="sr-only">
          Search investigations
        </label>
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <input
          ref={searchRef}
          id={searchId}
          type="search"
          value={view.query}
          onChange={(event) => onView({ query: event.target.value })}
          onFocus={onSearchFocus}
          onKeyDown={(event) => {
            // Escape clears a search before it closes anything else.
            if (event.key !== "Escape" || !view.query) return;
            event.stopPropagation();
            onView({ query: "" });
          }}
          placeholder="Search all investigations"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {view.query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onView({ query: "" });
              searchRef.current?.focus();
            }}
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="case-wb-split">
        <WorkbenchRail
          label="Investigation categories"
          panelId={panelId}
          activeId={query ? null : (category?.id ?? null)}
          onSelect={(categoryId) => onView({ categoryId, query: "" })}
          items={layout.investigation.map(({ id, label, sections: parts }) => ({
            id,
            label,
            count: {
              value: parts.flatMap(({ items }) => items).filter((item) => isSelected.has(item.id))
                .length,
              label: "ticked",
            },
          }))}
        />
        <div
          key={query ? "search" : category?.id}
          ref={panelRef}
          id={panelId}
          role="tabpanel"
          tabIndex={-1}
          aria-label={query ? "Search results" : category?.label}
          className="case-wb-scroll case-wb-tests"
        >
          {sections.map((section) => (
            <fieldset key={section.id}>
              <legend className="case-wb-heading" role={query ? "status" : undefined}>
                {section.label}
              </legend>
              {section.items.map((item) => (
                <TestRow
                  key={item.id}
                  item={item}
                  checked={isSelected.has(item.id)}
                  done={done.has(item.id)}
                  onToggle={() => toggle(item.id)}
                />
              ))}
            </fieldset>
          ))}
          {query && matches.length === 0 && (
            <p className="case-wb-empty">
              No test matches “{view.query.trim()}”. Try another name or an abbreviation.
            </p>
          )}
        </div>
      </div>

      <div className="case-wb-order">
        <p role="status" className="min-w-0 flex-1">
          {selected.length === 0 ? (
            <span className="case-wb-order-hint">
              Tick tests to order them together. Blood tests share one wait.
            </span>
          ) : (
            <>
              <strong>{selected.length} selected</strong> · {minutesLabel(totals.minutes)} · $
              {totals.cost}
            </>
          )}
        </p>
        {selected.length > 0 && (
          <>
            <button
              type="button"
              className="case-wb-clear"
              onClick={() => {
                onView({ selected: [] });
                focusList();
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="case-primary-button px-4 py-2 text-sm"
              disabled={busy}
              onClick={() => {
                focusList();
                onPerform(selected);
              }}
            >
              Order {selected.length === 1 ? "test" : `${selected.length} tests`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function TestRow({
  item,
  checked,
  done,
  onToggle,
}: {
  item: WorkbenchItem;
  checked: boolean;
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <label
      className="case-wb-test"
      data-checked={checked || undefined}
      data-done={done || undefined}
    >
      {done ? (
        <span className="case-wb-test-done">
          <Check className="size-3.5" aria-hidden="true" />
          <span className="sr-only">Done:</span>
        </span>
      ) : (
        <input type="checkbox" checked={checked} onChange={onToggle} />
      )}
      <span className="min-w-0 flex-1">
        <span className="case-wb-test-label">{item.label}</span>
        {item.detail && <span className="case-wb-test-detail">{item.detail}</span>}
      </span>
      <span className="case-wb-test-meta">
        <span>{minutesLabel(item.minutes)}</span>
        <span>{item.cost > 0 ? `$${item.cost}` : "Free"}</span>
      </span>
    </label>
  );
}
