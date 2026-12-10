/**
 * Compact (phone / tablet, below `lg`) chrome shared by the Anatomy Lab's immersive workspaces:
 * the 3D Explorer, guided lessons and the Histology microscope. Everything here renders inside
 * the dark `.anatomy-lab` workspace (styles in anatomy-lab.css, "Compact chrome"), so desktop
 * layouts never see it.
 *
 *  - `LabTip`: press-and-hold tip naming an icon-only control (see components/icon-tip.tsx).
 *  - `LabMenu`: an in-workspace menu (dark, keyboard and touch friendly).
 *  - `useSheetDrag`: drag a bottom sheet's handle to resize it between snap sizes.
 *  - `LabHints`: one-time notes, one at a time: tap a structure for its details, then press and
 *    hold an icon for its name.
 *  - `revealingActions`: wraps a panel's actions so a sheet covering the model lowers first.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { Hand, Pointer, X } from "lucide-react";
import { IconTip, IconTipProvider, IconTipsEnabled } from "@/components/icon-tip";

// ------------------------------------------------------------------------------------ tips

/** Turns icon tips on for a compact workspace (desktop keeps native `title` tooltips). */
export function LabTipsScope({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return (
    <IconTipProvider delayDuration={350} skipDelayDuration={200}>
      <IconTipsEnabled.Provider value={enabled}>{children}</IconTipsEnabled.Provider>
    </IconTipProvider>
  );
}

export function LabTip({
  label,
  side = "bottom",
  align = "center",
  children,
}: {
  label: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  children: ReactElement;
}) {
  return (
    <IconTip label={label} side={side} align={align}>
      {children}
    </IconTip>
  );
}

const HINT_KEYS = { tap: "jua:lab-tap-hint", tips: "jua:lab-icon-tips-hint" } as const;
type HintId = keyof typeof HINT_KEYS;

function hintSeen(id: HintId) {
  try {
    return window.localStorage.getItem(HINT_KEYS[id]) === "1";
  } catch {
    return true;
  }
}

/**
 * One-time hints for new users, one at a time and once per device. First (where the workspace
 * passes `tap`) how to see a structure's details, then that icons name themselves on
 * press-and-hold. Each goes away with its close button or after a while; the tap hint also goes
 * once the user selects a structure while it is showing.
 */
export function LabHints({
  show,
  tap,
}: {
  show: boolean;
  /** Where structures can be tapped: what to say, and the structure selected right now. */
  tap?: { text: string; selectedId: string | null } | undefined;
}) {
  // Read on the client only (localStorage); `null` until then.
  const [seen, setSeen] = useState<Record<HintId, boolean> | null>(null);
  const [visible, setVisible] = useState(false);
  const shownOne = useRef(false);
  useEffect(() => setSeen({ tap: hintSeen("tap"), tips: hintSeen("tips") }), []);

  const current: HintId | null = !seen
    ? null
    : tap && !seen.tap
      ? "tap"
      : !seen.tips
        ? "tips"
        : null;
  const blocked = !show || !current;

  const dismiss = useCallback((id: HintId) => {
    setVisible(false);
    setSeen((v) => (v ? { ...v, [id]: true } : v));
    try {
      window.localStorage.setItem(HINT_KEYS[id], "1");
    } catch {
      /* private mode: the hint may show again */
    }
  }, []);

  // Something covers the workspace (a full sheet, a menu): step aside without counting as seen.
  useEffect(() => {
    if (blocked) setVisible(false);
  }, [blocked]);
  // Appear a moment after the workspace settles; a later hint waits longer than the first.
  useEffect(() => {
    if (blocked) return;
    const t = window.setTimeout(
      () => {
        shownOne.current = true;
        setVisible(true);
      },
      shownOne.current ? 2500 : 900,
    );
    return () => window.clearTimeout(t);
  }, [blocked, current]);
  useEffect(() => {
    if (!visible || !current) return;
    const t = window.setTimeout(() => dismiss(current), 9000);
    return () => window.clearTimeout(t);
  }, [visible, current, dismiss]);
  // Selecting a structure while the tap hint is up means it has been learned.
  const selectedId = tap?.selectedId ?? null;
  const lastSelected = useRef(selectedId);
  useEffect(() => {
    const before = lastSelected.current;
    lastSelected.current = selectedId;
    if (visible && current === "tap" && selectedId && selectedId !== before) dismiss("tap");
  }, [visible, current, selectedId, dismiss]);

  if (!visible || blocked || !current) return null;
  return (
    <div className="lab-tips-hint" role="status">
      {current === "tap" ? <Pointer size={16} aria-hidden /> : <Hand size={16} aria-hidden />}
      <span>{current === "tap" ? tap!.text : "Press and hold any icon to see what it does."}</span>
      <button type="button" onClick={() => dismiss(current)} aria-label="Dismiss tip">
        <X size={15} />
      </button>
    </div>
  );
}

/**
 * The same actions, each lowering a sheet that covers the model before it runs, so the change
 * it makes to the model (focus, isolate, hide, opacity, another structure) can be seen.
 */
export function revealingActions<T extends object>(actions: T, reveal: () => void): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(actions))
    out[k] =
      typeof v === "function"
        ? (...args: unknown[]) => {
            reveal();
            return (v as (...a: unknown[]) => unknown)(...args);
          }
        : v;
  return out as T;
}

// ------------------------------------------------------------------------------------ menu

const MenuClose = createContext<() => void>(() => {});
/** Close the enclosing `LabMenu` (for custom items such as links). */
export const useLabMenuClose = () => useContext(MenuClose);

/**
 * A small menu anchored to its trigger. Opens below it (above with `placement="top"`, beside it
 * with `placement="left"`), closes
 * on Escape, outside presses and item choice, and moves focus with the arrow keys.
 */
export function LabMenu({
  label,
  renderTrigger,
  children,
  align = "end",
  placement = "bottom",
  className = "",
}: {
  /** Accessible name of the menu. */
  label: string;
  renderTrigger: (p: {
    open: boolean;
    props: ButtonHTMLAttributes<HTMLButtonElement> & { ref: RefObject<HTMLButtonElement | null> };
  }) => ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  placement?: "bottom" | "top" | "left";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    const first = menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])');
    first?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    const items = [
      ...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []),
    ];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : e.key === "ArrowDown"
            ? (i + 1) % items.length
            : (i - 1 + items.length) % items.length;
    items[next]!.focus();
  };

  return (
    <div className={`lab-menu-wrap ${className}`} ref={wrap}>
      {renderTrigger({
        open,
        props: {
          ref: trigger,
          type: "button",
          "aria-haspopup": "menu",
          "aria-expanded": open,
          "aria-controls": open ? id : undefined,
          onClick: () => setOpen((o) => !o),
        },
      })}
      {open && (
        <MenuClose.Provider value={() => close(false)}>
          <div
            ref={menu}
            id={id}
            role="menu"
            aria-label={label}
            className="lab-menu"
            data-align={align}
            data-placement={placement}
            onKeyDown={onKeyDown}
          >
            {children}
          </div>
        </MenuClose.Provider>
      )}
    </div>
  );
}

export function LabMenuItem({
  icon,
  children,
  hint,
  onSelect,
  disabled,
  current,
}: {
  icon?: ReactNode;
  children: ReactNode;
  /** Second line (status, reason it is unavailable…). */
  hint?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /** Marks the current choice (stage, mode…). */
  current?: boolean;
}) {
  const close = useLabMenuClose();
  return (
    <button
      type="button"
      role="menuitem"
      className="lab-menu-item"
      disabled={disabled}
      aria-current={current ? "true" : undefined}
      onClick={() => {
        close();
        onSelect();
      }}
    >
      {icon && <span className="lab-menu-icon">{icon}</span>}
      <span className="lab-menu-text">
        {children}
        {hint && <small>{hint}</small>}
      </span>
    </button>
  );
}

export function LabMenuNote({ children }: { children: ReactNode }) {
  return <p className="lab-menu-note">{children}</p>;
}

// ------------------------------------------------------------------------------------ sheets

export type DragDirection = "up" | "down" | null;

/**
 * Drag a bottom sheet by its handle: the sheet follows the finger (its height is set inline while
 * dragging), and on release `onRelease` gets the direction of a deliberate drag or flick, so the
 * caller can step to the next snap size. A tap without movement calls `onTap`.
 */
export function useSheetDrag(
  sheet: RefObject<HTMLElement | null>,
  {
    onRelease,
    onTap,
    minHeight = 64,
    zone,
  }: {
    onRelease: (dir: DragDirection) => void;
    onTap?: () => void;
    minHeight?: number;
    /** Only presses inside elements matching this selector start a drag (e.g. the header). */
    zone?: string;
  },
) {
  const st = useRef<{ y0: number; h0: number; t0: number; moved: boolean; id: number } | null>(
    null,
  );
  const cb = useRef({ onRelease, onTap });
  cb.current = { onRelease, onTap };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (zone && !target.closest(zone)) return;
    // Controls inside the handle keep their own taps (the handle itself may be a button).
    const control = target.closest(
      "button, a, input, select, textarea, label, summary, [data-no-drag]",
    );
    if (control && control !== e.currentTarget && !control.hasAttribute("data-sheet-grip")) return;
    const el = sheet.current;
    if (!el) return;
    st.current = {
      y0: e.clientY,
      h0: el.getBoundingClientRect().height,
      t0: performance.now(),
      moved: false,
      id: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = st.current;
    const el = sheet.current;
    if (!s || !el || e.pointerId !== s.id) return;
    const dy = e.clientY - s.y0;
    if (!s.moved && Math.abs(dy) < 6) return;
    s.moved = true;
    el.style.transition = "none";
    const max = window.innerHeight - 48;
    el.style.height = `${Math.min(max, Math.max(minHeight, s.h0 - dy))}px`;
  };
  const end = (e: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const s = st.current;
    const el = sheet.current;
    st.current = null;
    if (!s || !el || e.pointerId !== s.id) return;
    if (!s.moved) {
      if (!cancelled) cb.current.onTap?.();
      return;
    }
    const dy = e.clientY - s.y0;
    const v = dy / Math.max(1, performance.now() - s.t0);
    // A drag that started on a control (the grip button) must not also "click" it.
    const swallow = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
    cb.current.onRelease(dy > 48 || v > 0.6 ? "down" : dy < -48 || v < -0.6 ? "up" : null);
    // Let the new size render first, then animate from where the finger left the sheet.
    requestAnimationFrame(() => {
      el.style.transition = "";
      el.style.height = "";
    });
  };
  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => end(e, false),
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => end(e, true),
  };
}

/** Next snap size after a drag: one step up or down, `null` = close (when allowed). */
export function stepSize<T extends string>(
  sizes: readonly T[],
  current: T,
  dir: DragDirection,
): T | null {
  const i = sizes.indexOf(current);
  if (dir === "up") return sizes[Math.min(sizes.length - 1, i + 1)]!;
  if (dir === "down") return i <= 0 ? null : sizes[i - 1]!;
  return current;
}
