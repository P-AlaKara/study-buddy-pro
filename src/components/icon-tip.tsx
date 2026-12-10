import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

/** How long a finger must rest on a control before its tip shows. */
const LONG_PRESS_MS = 450;
/** How long a tip opened by touch stays up. */
const TOUCH_TIP_MS = 1800;
/** Finger travel that turns a press into a scroll or swipe. */
const MOVE_TOLERANCE = 10;

/**
 * Whether icon tips are on. Compact (phone / tablet) layouts turn them on for
 * their icon-only controls; desktop layouts keep their own labels and native
 * `title` tooltips, so they render unchanged.
 */
export const IconTipsEnabled = createContext(false);

/**
 * A descriptive tip for an icon-only control. Mouse users see it on hover and
 * keyboard users on focus. Touch users press and hold the control, the iOS /
 * Android convention for naming an icon: the tip shows and the control is not
 * triggered, so holding is always safe.
 *
 * The child must be a single element that accepts a ref and event props (a
 * button or link); it keeps its own `aria-label`, so the tip is extra
 * description, never the only name. When tips are off the child renders as it
 * is. Needs an `IconTipProvider` above it.
 */
export function IconTip({
  label,
  side = "bottom",
  align = "center",
  enabled,
  className = "icon-tip",
  arrowClassName = "icon-tip-arrow",
  children,
}: {
  label: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Overrides `IconTipsEnabled`. */
  enabled?: boolean;
  className?: string;
  arrowClassName?: string;
  children: ReactElement;
}) {
  const fromContext = useContext(IconTipsEnabled);
  const on = enabled ?? fromContext;
  const [open, setOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  /** A long press showed the tip: swallow the click that may follow. */
  const longPressed = useRef(false);
  /** When touch opened the tip, so the release itself cannot close it again. */
  const touchOpenedAt = useRef(0);

  useEffect(
    () => () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  function cancelPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressStart.current = null;
  }

  if (!on) return children;

  return (
    <TooltipPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && Date.now() - touchOpenedAt.current < 600) return;
        setOpen(next);
      }}
    >
      <TooltipPrimitive.Trigger
        asChild
        onPointerDown={(event) => {
          longPressed.current = false;
          if (event.pointerType !== "touch") return;
          cancelPress();
          pressStart.current = { x: event.clientX, y: event.clientY };
          pressTimer.current = setTimeout(() => {
            pressTimer.current = null;
            longPressed.current = true;
            touchOpenedAt.current = Date.now();
            setOpen(true);
            if (hideTimer.current) clearTimeout(hideTimer.current);
            hideTimer.current = setTimeout(() => {
              touchOpenedAt.current = 0;
              setOpen(false);
            }, TOUCH_TIP_MS);
          }, LONG_PRESS_MS);
        }}
        onPointerMove={(event) => {
          const start = pressStart.current;
          if (!start) return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE) {
            cancelPress();
          }
        }}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(event) => {
          // Android opens a context menu on long press; the tip replaces it.
          if (longPressed.current || pressStart.current) event.preventDefault();
        }}
        onClickCapture={(event) => {
          if (!longPressed.current) return;
          longPressed.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={10}
          className={className}
        >
          {label}
          <TooltipPrimitive.Arrow className={arrowClassName} width={10} height={5} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export const IconTipProvider = TooltipPrimitive.Provider;
