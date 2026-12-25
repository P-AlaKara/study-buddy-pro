import { useEffect, useRef, type KeyboardEvent } from "react";

export interface RailItem {
  id: string;
  label: string;
  /** Small count beside the label, with its meaning for screen readers. */
  count?: { value: number; label: string } | undefined;
}

/**
 * The list of body systems or test categories. A column beside the panel on
 * desktop; a row of chips that scrolls sideways on phones and tablets.
 */
export function WorkbenchRail({
  items,
  activeId,
  label,
  panelId,
  onSelect,
}: {
  items: readonly RailItem[];
  /** Null while a search covers every category. */
  activeId: string | null;
  label: string;
  panelId: string;
  onSelect: (id: string) => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const focusId = activeId ?? items[0]?.id;

  // Keep the open chip in view when the row scrolls sideways.
  useEffect(() => {
    const rail = railRef.current;
    const chip = rail?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!rail || !chip || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollTo({ left: chip.offsetLeft - (rail.clientWidth - chip.offsetWidth) / 2 });
  }, [activeId]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = items.findIndex((item) => item.id === focusId);
    const target =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? (current + 1) % items.length
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? (current - 1 + items.length) % items.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : null;
    const next = target === null ? undefined : items[target];
    if (!next) return;
    event.preventDefault();
    onSelect(next.id);
    railRef.current?.querySelector<HTMLElement>(`[data-rail="${next.id}"]`)?.focus();
  }

  return (
    <div
      ref={railRef}
      className="case-wb-rail"
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className="case-wb-rail-item"
          data-rail={item.id}
          aria-selected={item.id === activeId}
          aria-controls={panelId}
          tabIndex={item.id === focusId ? 0 : -1}
          onClick={() => onSelect(item.id)}
        >
          <span className="min-w-0">{item.label}</span>
          {item.count && item.count.value > 0 && (
            <span className="case-wb-rail-count">
              {item.count.value}
              <span className="sr-only"> {item.count.label}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
