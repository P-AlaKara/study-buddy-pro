import { useId } from "react";
import { ChoiceTile } from "./choice-tile.js";
import type { WorkbenchProps } from "./workbench-view.js";

/** Topics of the history under three headings. Choosing one takes that history. */
export function HistoryWorkbench({ layout, done, busy, onPerform }: WorkbenchProps) {
  const headingId = useId();
  return (
    <div className="case-wb-scroll case-wb-history">
      {layout.history.map((group, groupIndex) => (
        <section key={group.id} aria-labelledby={`${headingId}-${group.id}`}>
          <h3 id={`${headingId}-${group.id}`} className="case-wb-heading">
            {group.label}
          </h3>
          <div className="case-wb-tiles">
            {group.items.map((item, index) => (
              <ChoiceTile
                key={item.id}
                item={item}
                done={done.has(item.id)}
                busy={busy}
                onChoose={() => onPerform([item.id])}
                tourId={groupIndex === 0 && index === 0 ? "tray-card" : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
