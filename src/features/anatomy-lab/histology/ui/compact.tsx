/**
 * Histology Lab on phones and tablets (below `lg`): the top bar and the draggable bottom sheet
 * shared by the microscope workspace, Compare and Practice. Desktop never renders these.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, Ellipsis } from "lucide-react";
import { LabMenu, LabTip, stepSize, useSheetDrag } from "../../ui/compact-chrome";

export const HL_SHEET_SIZES = ["peek", "half", "full"] as const;
export type HlSheetSize = (typeof HL_SHEET_SIZES)[number];

/** Space the bar and the mode row take at the top of the stage. */
export const HL_COMPACT_TOP = 116;

/**
 * Sheet height used to frame the specimen above it. A full sheet covers the stage, so the image
 * keeps its half-sheet framing underneath.
 */
export function hlSheetHeight(size: HlSheetSize, viewportHeight: number) {
  return size === "peek" ? 168 : Math.round(viewportHeight * 0.52);
}

export function useViewport() {
  const [v, setV] = useState({ w: 390, h: 800 });
  useEffect(() => {
    const on = () => setV({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return v;
}

/**
 * A phone held sideways (the same test as the 3D Explorer): the sheet docks to the right as a
 * side panel instead of covering the bottom, so the specimen keeps the full height.
 */
export function hlSideways(isMobile: boolean, v: { w: number; h: number }) {
  return isMobile && v.w > v.h && v.h < 560;
}

/** Room the side panel takes on the right, gap included. */
export function hlSideRoom(w: number) {
  return Math.min(360, Math.round(w * 0.46)) + 16;
}

type ExitTo = {
  label: string;
  to: "/labs/anatomy/histology" | "/labs/anatomy/histology/topics/$topicId";
  topicId?: string | undefined;
};

/** Back · title (optionally a button) · ⋯ menu. */
export function HlBar({
  exitTo,
  title,
  sub,
  onTitle,
  titleLabel,
  menu,
}: {
  exitTo: ExitTo;
  title: string;
  sub: string;
  /** Makes the title a button (e.g. to open the specimen list). */
  onTitle?: (() => void) | undefined;
  titleLabel?: string | undefined;
  menu: ReactNode;
}) {
  const name = (
    <>
      <span className="lab-bar-name">
        <span>{title}</span>
        {onTitle && <ChevronDown size={16} aria-hidden />}
      </span>
      <span className="lab-bar-sub">{sub}</span>
    </>
  );
  return (
    <header className="lab-bar hl-bar">
      <LabTip label={exitTo.label} align="start">
        <Link
          to={exitTo.to}
          params={exitTo.topicId ? { topicId: exitTo.topicId } : {}}
          className="lab-round"
          aria-label={`Back to ${exitTo.label}`}
        >
          <ArrowLeft size={20} />
        </Link>
      </LabTip>
      {onTitle ? (
        <button
          type="button"
          className="lab-bar-title"
          onClick={onTitle}
          aria-haspopup="dialog"
          aria-label={titleLabel ?? title}
        >
          {name}
        </button>
      ) : (
        <div className="lab-bar-title">{name}</div>
      )}
      <LabMenu
        label="Histology Lab menu"
        renderTrigger={({ props }) => (
          <LabTip label="More options" align="end">
            <button {...props} className="lab-round" aria-label="More options">
              <Ellipsis size={20} />
            </button>
          </LabTip>
        )}
      >
        {menu}
      </LabMenu>
    </header>
  );
}

/**
 * Bottom sheet that never blocks the specimen: drag its grip (or head) between peek, half and
 * full, or tap the grip to step through them.
 */
export function HlSheet({
  size,
  onSize,
  label,
  head,
  children,
}: {
  size: HlSheetSize;
  onSize: (s: HlSheetSize) => void;
  label: string;
  head?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useSheetDrag(ref, {
    zone: ".hl-grip, .hl-sheet-head",
    minHeight: 96,
    onRelease: (dir) => onSize(stepSize(HL_SHEET_SIZES, size, dir) ?? "peek"),
  });
  return (
    <aside ref={ref} className="hl-bsheet al-panel" data-size={size} aria-label={label} {...drag}>
      <button
        type="button"
        className="hl-grip"
        data-sheet-grip
        aria-label={size === "full" ? "Shrink the panel" : "Expand the panel"}
        aria-expanded={size !== "peek"}
        onClick={() => onSize(size === "peek" ? "half" : size === "half" ? "full" : "peek")}
      >
        <span className="al-sheet-grip" aria-hidden />
      </button>
      {head && <div className="hl-sheet-head">{head}</div>}
      <div className="hl-scroll">{children}</div>
    </aside>
  );
}
