import { useId } from "react";
import { ListChecks } from "lucide-react";
import type { MedicalCase } from "../../schema.js";
import { planSteps, planTotals } from "../../workbench.js";
import { ChoiceTile } from "./choice-tile.js";
import { WorkbenchRail } from "./workbench-rail.js";
import { minutesLabel, type WorkbenchProps } from "./workbench-view.js";

/** Body systems, and the parts of the open system's examination. */
export function ExaminationWorkbench({
  caseDefinition,
  layout,
  view,
  onView,
  done,
  busy,
  onPerform,
}: WorkbenchProps & { caseDefinition: MedicalCase }) {
  const panelId = useId();
  const system =
    layout.examination.find((candidate) => candidate.id === view.systemId) ?? layout.examination[0];
  if (!system) return null;
  const remaining = system.items.filter((item) => !done.has(item.id)).map((item) => item.id);
  const { minutes } = planTotals(planSteps(caseDefinition, remaining));

  return (
    <div className="case-wb-split">
      <WorkbenchRail
        label="Body systems"
        panelId={panelId}
        activeId={system.id}
        onSelect={(systemId) => onView({ systemId })}
        items={layout.examination.map(({ id, label, items }) => ({
          id,
          label,
          count: { value: items.filter((item) => done.has(item.id)).length, label: "done" },
        }))}
      />
      <div
        key={system.id}
        id={panelId}
        role="tabpanel"
        aria-label={system.label}
        className="case-wb-scroll"
      >
        <div className="case-wb-panel-head">
          <h3 className="case-wb-heading">{system.label}</h3>
          {system.items.length > 1 && (
            <button
              type="button"
              className="case-wb-secondary"
              aria-disabled={busy || remaining.length === 0}
              onClick={() => {
                if (!busy && remaining.length > 0) onPerform(remaining);
              }}
            >
              <ListChecks className="size-3.5" aria-hidden="true" />
              {remaining.length === 0
                ? "All examined"
                : `${remaining.length === system.items.length ? "Full examination" : "Examine the rest"} · ${minutesLabel(minutes)}`}
            </button>
          )}
        </div>
        <div className="case-wb-tiles" data-columns="2">
          {system.items.map((item) => (
            <ChoiceTile
              key={item.id}
              item={item}
              done={done.has(item.id)}
              busy={busy}
              onChoose={() => onPerform([item.id])}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
