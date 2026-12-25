import { Link } from "@tanstack/react-router";
import { ArrowLeft, Clock3, Compass, Lightbulb, UserRound } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useAuth } from "@/features/auth/auth-context";
import { formatCaseClock, type GameState } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import { caseNumberLabel } from "./case-panel.js";
import { liveScore } from "./case-constants.js";
import { ScoreMeter } from "./case-ui.js";
import { EncounterMenu } from "./encounter-menu.js";
import { HudTip } from "./hud-tooltip.js";

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/**
 * The floating command bar over the ward: way home, case identity, the
 * simulated clock and the student's standing. Below `lg` it is the native
 * app bar: back, the simulated clock alone in the centre (the case's title
 * and patient are in the case tools drawer), and a "more" menu with the
 * standing and the tour; hints and commit live on the stage there.
 */
export function EncounterTopBar({
  caseDefinition,
  game,
  menuOpen,
  onMenuOpenChange,
  onOpenTour,
}: {
  caseDefinition: MedicalCase;
  game: GameState;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onOpenTour: () => void;
}) {
  const { profile } = useAuth();
  const name = profile?.name ?? "";

  return (
    <header className="case-topbar">
      <div className="case-topbar-group">
        <HudTip label="Back to the case library. Your progress is saved." align="start">
          <Link
            to="/cases"
            className="case-hud-icon grid size-11"
            aria-label="Back to cases"
            title="Back to cases"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
        </HudTip>
        <Link
          to="/"
          className="case-float-pill hidden items-center py-1.5 pl-1.5 pr-3 md:flex"
          aria-label="Jua home"
        >
          <BrandLogo className="gap-2" markClassName="size-8" wordmarkClassName="h-6.5" />
        </Link>
      </div>

      {/* Below lg only the clock shows here; the title stays as the page's
          (visually hidden) heading. */}
      <h1 className="sr-only lg:hidden">{caseDefinition.title}</h1>
      <HudTip label="Simulated time. It only moves when you act.">
        <div className="case-float-pill case-topbar-center">
          <span className="hidden rounded-full bg-[var(--case-accent-soft)] px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--case-accent-ink)] lg:inline-flex">
            {caseNumberLabel(caseDefinition.id)}
          </span>
          <h1 className="hidden min-w-0 truncate font-display text-[15px] font-black text-slate-900 md:text-lg lg:block">
            {caseDefinition.title}
          </h1>
          <span className="hidden h-6 w-px bg-[var(--case-border)] lg:block" aria-hidden="true" />
          <span className="flex shrink-0 items-center gap-1.5 text-slate-700" data-tour="clock">
            <Clock3 className="size-4 text-slate-400" />
            <span className="sr-only lg:hidden">Simulated time</span>
            <span className="case-topbar-time font-mono text-sm font-black">
              {formatCaseClock(game.timeMinute)}
            </span>
            <span className="hidden text-[10px] font-bold text-slate-400 lg:inline">
              Simulated time
            </span>
          </span>
        </div>
      </HudTip>

      <div className="case-topbar-group justify-end">
        {/* Below lg the tour is in the "more" menu. */}
        <button
          type="button"
          onClick={onOpenTour}
          data-tour="tour-button"
          className="case-float-pill case-tour-trigger hidden gap-1.5 px-3 py-2 text-xs font-extrabold text-slate-700 lg:inline-flex"
          aria-label="Take the case tour"
        >
          <Compass className="size-4 text-[var(--hud-brand)]" />
          Tour
        </button>
        <div className="hidden xl:block" data-tour="score">
          <ScoreMeter score={liveScore(game.score)} maximum={game.score.maximum} />
        </div>
        <span
          className="case-float-pill hidden items-center gap-1.5 px-3 py-2 text-xs font-extrabold text-slate-700 lg:inline-flex"
          title="Hints used"
          data-tour="hints-used"
        >
          <Lightbulb className="size-4 text-[var(--case-yellow-ink)]" />
          {game.hintsUsed.length} hints
        </span>
        <span
          className="case-float-pill hidden size-11 place-items-center bg-[var(--case-mint-soft)] text-xs font-black text-[var(--case-mint-ink)] lg:grid"
          aria-label={name ? `Signed in as ${name}` : "Signed in"}
          title={name || undefined}
        >
          {name ? initials(name) : <UserRound className="size-4" />}
        </span>

        <span className="lg:hidden">
          <EncounterMenu
            caseDefinition={caseDefinition}
            game={game}
            open={menuOpen}
            onOpenChange={onMenuOpenChange}
            onOpenTour={onOpenTour}
          />
        </span>
      </div>
    </header>
  );
}
