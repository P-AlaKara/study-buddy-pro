import { Check, Clock3 } from "lucide-react";
import type { WorkbenchItem } from "../../workbench.js";
import { minutesLabel } from "./workbench-view.js";

/**
 * One history topic or examination: a single click carries it out. It stays
 * focusable once done, so the keyboard keeps its place in the list.
 */
export function ChoiceTile({
  item,
  done,
  busy,
  onChoose,
  tourId,
}: {
  item: WorkbenchItem;
  done: boolean;
  busy: boolean;
  onChoose: () => void;
  /** Spotlight anchor for the case tour. */
  tourId?: string | undefined;
}) {
  return (
    <button
      type="button"
      className="case-wb-tile"
      data-done={done || undefined}
      data-tour={tourId}
      aria-disabled={done || busy}
      onClick={() => {
        if (!done && !busy) onChoose();
      }}
    >
      <span className="case-wb-tile-label">{item.label}</span>
      <span className="case-wb-tile-meta">
        {done ? (
          <>
            <Check className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Done</span>
          </>
        ) : (
          <>
            <Clock3 className="size-3" aria-hidden="true" /> {minutesLabel(item.minutes)}
          </>
        )}
      </span>
      {item.detail && <span className="case-wb-tile-detail">{item.detail}</span>}
    </button>
  );
}
