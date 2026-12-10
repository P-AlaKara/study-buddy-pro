import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import { IconTip, IconTipProvider } from "@/components/icon-tip";

/**
 * Whether tips are on. The encounter turns them on for the phone / tablet
 * HUD, whose controls are icon-only; the desktop HUD keeps its own labels.
 */
export const HudTipsEnabled = createContext(false);

/**
 * A descriptive tip for an icon-only HUD control (hover, focus, or press and
 * hold on touch). The shared `IconTip` in the encounter's colours; see there
 * for the behaviour. Outside `HudTipsEnabled` the child renders as it is.
 */
export function HudTip({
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
  const enabled = useContext(HudTipsEnabled);
  return (
    <IconTip
      label={label}
      side={side}
      align={align}
      enabled={enabled}
      className="case-hud-tooltip"
      arrowClassName="case-hud-tooltip-arrow"
    >
      {children}
    </IconTip>
  );
}

export const HudTipProvider = IconTipProvider;
