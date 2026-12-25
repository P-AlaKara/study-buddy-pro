import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Clock3, Compass, Gauge, Lightbulb, MoreHorizontal } from "lucide-react";
import { formatCaseClock, type GameState } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import { liveScore } from "./case-constants.js";
import { HudTip } from "./hud-tooltip.js";

/**
 * The phone / tablet top bar's "more" menu: the student's standing (simulated
 * time, efficiency, hints used), which the desktop top bar shows inline, and
 * the case tour. Hints themselves and the commit action stay on the stage,
 * one tap away.
 */
export function EncounterMenu({
  caseDefinition,
  game,
  open,
  onOpenChange,
  onOpenTour,
}: {
  caseDefinition: MedicalCase;
  game: GameState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenTour: () => void;
}) {
  const { maximum } = game.score;
  const total = liveScore(game.score);
  const percent = maximum > 0 ? Math.round((Math.max(0, total) / maximum) * 100) : 0;
  const hintsUsed = game.hintsUsed.length;
  const hintsTotal = caseDefinition.hints.length;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <HudTip label="Case menu: time, efficiency, hints used and the tour" align="end">
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            className="case-hud-icon grid size-11"
            aria-label="Case menu"
            data-tour="more-menu"
          >
            <MoreHorizontal className="size-5" />
          </button>
        </PopoverPrimitive.Trigger>
      </HudTip>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="case-hud-menu"
          aria-label="Case menu"
        >
          <div className="space-y-1">
            <div className="case-hud-menu-row">
              <span className="case-hud-menu-icon">
                <Clock3 className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="case-hud-menu-label">Simulated time</p>
                <p className="font-mono text-[15px] font-black text-[var(--hud-navy)]">
                  {formatCaseClock(game.timeMinute)}
                </p>
                <p className="text-[11px] font-bold text-[var(--hud-muted)]">
                  Moves only when you act
                </p>
              </div>
            </div>
            <div className="case-hud-menu-row">
              <span className="case-hud-menu-icon">
                <Gauge className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="case-hud-menu-label">Efficiency</p>
                <p className="flex items-center gap-2">
                  <span className="text-[15px] font-black text-[var(--hud-navy)]">{total}</span>
                  <span className="text-[11px] font-bold text-[var(--hud-muted)]">points</span>
                </p>
                <div
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/70"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-[var(--case-accent)]"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="case-hud-menu-row">
              <span className="case-hud-menu-icon text-[var(--case-yellow-ink)]">
                <Lightbulb className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="case-hud-menu-label">Hints used</p>
                <p className="text-[15px] font-black text-[var(--hud-navy)]">
                  {hintsUsed}
                  <span className="text-[11px] font-bold text-[var(--hud-muted)]">
                    {" "}
                    of {hintsTotal}
                  </span>
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="case-hud-menu-action"
            data-tour="tour-button"
            onClick={() => {
              onOpenChange(false);
              onOpenTour();
            }}
          >
            <Compass className="size-4 text-[var(--hud-brand)]" />
            Take the case tour
          </button>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
