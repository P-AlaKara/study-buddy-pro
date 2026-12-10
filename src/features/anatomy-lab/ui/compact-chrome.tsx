/**
 * Compact (phone / tablet, below `lg`) chrome shared by the Anatomy Lab's immersive workspaces:
 * the 3D Explorer, guided lessons and the Histology microscope. Everything here renders inside
 * the dark `.anatomy-lab` workspace (styles in anatomy-lab.css, "Compact chrome"), so desktop
 * layouts never see it.
 *
 *  - `LabTip`: press-and-hold tip naming an icon-only control (see components/icon-tip.tsx).
 *  - `LabMenu`: an in-workspace menu (dark, keyboard and touch friendly).
 *  - `useSheetDrag`: drag a bottom sheet's handle to resize it between snap sizes.
 *  - `LabTipsHint`: a one-time note that icons can be pressed and held for their names.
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
import { Hand, X } from "lucide-react";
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

const HINT_KEY = "jua:lab-icon-tips-hint";

/**
 * One line, once per device: icons can be pressed and held to see what they do. Dismissed by its
 * close button or automatically after a while; never shown again afterwards.
 */
export function LabTipsHint({ show, className = "" }: { show: boolean; className?: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!show) return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(HINT_KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    const t = window.setTimeout(() => setVisible(true), 900);
    return () => window.clearTimeout(t);
  }, [show]);
  const dismiss = useCallback(() => {
    setVisible(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      /* private mode: the hint may show again */
    }
  }, []);
  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(dismiss, 9000);
    return () => window.clearTimeout(t);
  }, [visible, dismiss]);
  if (!visible || !show) return null;
  return (
    <div className={`lab-tips-hint ${className}`} role="status">
      <Hand size={16} aria-hidden />
      <span>Press and hold any icon to see what it does.</span>
      <button type="button" onClick={dismiss} aria-label="Dismiss tip">
        <X size={15} />
      </button>
    </div>
  );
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
