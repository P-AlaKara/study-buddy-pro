// Compact (phone / tablet, below `lg`) chrome for OSCE screens: the app bar
// that replaces the site header, a bottom action bar, and the live-station
// shell (fixed top with Quit + timer + tools, scrolling middle, bottom bar).
// Desktop screens never render these; see the `.osce-*` compact rules in
// styles.css.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { QuitStationButton } from "./station-chrome.js";

/**
 * The compact app bar: a back control on the left, a centred title and
 * screen controls on the right. Server-rendered pages (hub, library) can
 * render it unconditionally: it is hidden from `lg` up by the stylesheet.
 */
export function OsceAppBar({
  back,
  title,
  end,
}: {
  back: ReactNode;
  title: string;
  end?: ReactNode;
}) {
  return (
    <header className="osce-app-bar">
      <div className="flex">{back}</div>
      <p className="osce-app-bar-title">{title}</p>
      <div className="flex justify-end gap-1.5">{end}</div>
    </header>
  );
}

/**
 * Primary actions anchored to the bottom of a compact screen (with a spacer so
 * the end of the page is never covered). Steps aside while the keyboard is up.
 */
export function OsceActionBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="osce-action-spacer" aria-hidden="true" />
      <div className="osce-action-bar">
        <div className="osce-action-bar-inner">{children}</div>
      </div>
    </>
  );
}

/**
 * Keeps the live shell sized to the visible viewport, so the bottom bar rides
 * above the on-screen keyboard and the top stays put while typing. Marks the
 * shell `data-keyboard` while the keyboard covers a good part of the screen.
 */
function useVisualViewportBox(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    const viewport = window.visualViewport;
    if (!element || !viewport) return;
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        element.style.setProperty("--vv-height", `${viewport.height}px`);
        element.style.setProperty("--vv-top", `${viewport.offsetTop}px`);
        const keyboard = window.innerHeight - viewport.height > 140;
        element.toggleAttribute("data-keyboard", keyboard);
      });
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, [ref]);
}

/**
 * A live station screen below `lg`: the top (Quit, timer, tools, patient)
 * stays fixed, the middle scrolls, and the action bar sits at the bottom.
 */
export function LiveStation({
  label,
  top,
  bar,
  children,
  className = "",
}: {
  label: string;
  top: ReactNode;
  bar: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useVisualViewportBox(ref);
  return (
    <main ref={ref} className={`osce-live ${className}`} aria-label={label}>
      <div className="osce-live-top">{top}</div>
      <div className="osce-live-scroll">{children}</div>
      <div className="osce-live-bar">{bar}</div>
    </main>
  );
}

/** Quit on the left, the station timer on the right (with optional extras). */
export function LiveTopRow({
  timer,
  timerTourId = "station-timer",
  extra,
}: {
  timer: ReactNode;
  timerTourId?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="osce-live-toprow">
      <QuitStationButton variant="pill" />
      <div className="flex items-center gap-2">
        {extra}
        <div data-osce-tour={timerTourId}>{timer}</div>
      </div>
    </div>
  );
}

export interface StationTool {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Sheet title (defaults to the label). */
  title?: string | undefined;
  description?: ReactNode;
  badge?: string | number | null | undefined;
  tourId?: string | undefined;
  /** Sheet content; `close` dismisses the sheet. */
  content: (close: () => void) => ReactNode;
}

/** The row of tool tiles under the timer; each opens its own bottom sheet. */
export function StationTools({ tools }: { tools: StationTool[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // Keep the last sheet's content while it animates closed.
  const [shownId, setShownId] = useState<string | null>(null);
  const shown = tools.find((tool) => tool.id === shownId) ?? null;
  const close = () => setOpenId(null);
  return (
    <>
      <div className="osce-tools" role="toolbar" aria-label="Station tools">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              className="osce-tool"
              aria-haspopup="dialog"
              data-osce-tour={tool.tourId}
              onClick={() => {
                setShownId(tool.id);
                setOpenId(tool.id);
              }}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span>{tool.label}</span>
              {tool.badge !== null && tool.badge !== undefined && tool.badge !== 0 && (
                <span className="osce-tool-badge">{tool.badge}</span>
              )}
            </button>
          );
        })}
      </div>
      {shown && (
        <BottomSheet
          open={openId !== null}
          onOpenChange={(open) => !open && close()}
          title={shown.title ?? shown.label}
          icon={
            <span className="grid size-9 place-items-center rounded-2xl bg-pink-soft text-rose-800">
              <shown.icon className="size-[1.1rem]" aria-hidden="true" />
            </span>
          }
          description={shown.description}
        >
          {shown.content(close)}
        </BottomSheet>
      )}
    </>
  );
}

/** A full-width bottom-bar button (Finish task, Send, Submit answer…). */
export function BarButton({
  children,
  tone = "pink",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "pink" | "dark" | "soft" }) {
  const toneClass =
    tone === "dark"
      ? "bg-foreground text-background"
      : tone === "soft"
        ? "bg-card text-foreground"
        : "bg-pink text-primary-foreground";
  return (
    <button
      type="button"
      {...props}
      className={`osce-bar-button clay-button ${toneClass} ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

/** "Male, 54 years" under the patient's name. */
export function patientDetails(patient: { sex: string; age: number }): string {
  const sex = patient.sex ? patient.sex[0]!.toUpperCase() + patient.sex.slice(1) : "";
  return sex ? `${sex}, ${patient.age} years` : `${patient.age} years`;
}
