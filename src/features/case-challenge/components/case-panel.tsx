import { ChevronRight } from "lucide-react";
import type { GameState } from "../engine.js";
import type { MedicalCase } from "../schema.js";
import { WORKSPACE_TOOLS, workspaceToolMeta, type RightTab } from "./case-constants.js";
import { presentingTags } from "./patient-media.js";
import { StabilityPrompt } from "./stability-prompt.js";
import type { StabilityView } from "./use-stability-alert.js";
import type { VitalsFeed } from "./use-vitals-feed.js";
import { VitalsMonitor } from "./vitals-monitor.js";

export function caseNumberLabel(id: string): string {
  const match = id.match(/(\d+)/);
  return match?.[1] ? `Case ${match[1].padStart(2, "0")}` : "Case";
}

/**
 * The floating case panel: setting, title, who the patient is and why they
 * are here, the bedside-monitor vitals (with the stabilisation prompt beneath
 * them while the patient is unstable), then the three clinical-tool launchers. Each launcher opens that
 * one tool in the workspace; progression through the interaction categories
 * lives on the dock, so there is no second, competing stage list here.
 */
export function CasePanel({
  caseDefinition,
  game,
  onOpenWorkspace,
  unreadFindings,
  vitalsFeed,
  stability,
  onViewTreatments,
  announceVitals = false,
  variant = "panel",
  className = "",
}: {
  caseDefinition: MedicalCase;
  game: GameState;
  onOpenWorkspace: (tool: RightTab) => void;
  unreadFindings: number;
  vitalsFeed: VitalsFeed;
  stability: StabilityView;
  /** Open the Management options (the prompt's shortcut). */
  onViewTreatments: () => void;
  /** Whether this copy of the panel announces vital-sign changes to screen readers. */
  announceVitals?: boolean;
  /**
   * `panel`: the floating desktop case panel. `drawer`: the content of the
   * phone / tablet case-tools drawer: the tools first, then who the patient
   * is; no vitals (the stage shows them) and no surface of its own.
   */
  variant?: "panel" | "drawer";
  className?: string;
}) {
  const { patient } = caseDefinition;
  const tags = presentingTags(caseDefinition);
  const drawer = variant === "drawer";
  const toolCounts: Record<RightTab, number> = {
    chart: game.discoveredEvidence.length,
    notes: 0,
    differential: game.differential.length,
  };

  const identity = (
    <div data-tour="patient">
      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--hud-brand)]">
        {caseDefinition.setting}
      </p>
      {drawer ? (
        <h3 className="mt-0.5 font-display text-lg font-black leading-tight text-[var(--hud-navy)]">
          {caseDefinition.title}
        </h3>
      ) : (
        <h1 className="mt-0.5 font-display text-[22px] font-black leading-tight text-[var(--hud-navy)]">
          {caseDefinition.title}
        </h1>
      )}
      <p className="mt-2 text-[15px] font-black text-[var(--hud-brand)]">
        {patient.name}, {patient.age} <span className="text-[var(--hud-muted)]">•</span>{" "}
        {patient.sex}
      </p>
      <p className="mt-1 text-[13px] font-bold leading-snug text-[var(--hud-navy)]">
        {patient.chiefComplaint}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-white/45 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--hud-brand)]"
          >
            <span className="size-1.5 rounded-full bg-[var(--hud-brand)]" aria-hidden="true" />
            {tag}
          </span>
        ))}
      </div>
    </div>
  );

  const tools = (
    <ul className={drawer ? "space-y-2" : "space-y-1.5"}>
      {WORKSPACE_TOOLS.map((tool) => {
        const meta = workspaceToolMeta[tool];
        const Icon = meta.icon;
        const badge = tool === "chart" ? unreadFindings : 0;
        const count = toolCounts[tool];
        return (
          <li key={tool}>
            <button
              type="button"
              data-tour={`tool-${tool}`}
              onClick={() => onOpenWorkspace(tool)}
              className={`group flex w-full items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hud-brand)] ${
                drawer ? "min-h-14 bg-white/55 py-3" : "bg-white/40 py-2.5"
              }`}
            >
              <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-white/70 text-[var(--hud-brand)]">
                <Icon className="size-[18px]" />
                {badge > 0 && (
                  <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full bg-[var(--case-pink)] text-[9px] font-black text-white ring-2 ring-white">
                    {badge}
                    <span className="sr-only"> new findings</span>
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-1.5">
                  <span className="truncate text-[14px] font-black text-[var(--hud-navy)]">
                    {meta.label}
                  </span>
                  {count > 0 && (
                    <span className="shrink-0 text-[10px] font-black text-[var(--hud-muted)]">
                      {count}
                      <span className="sr-only"> {meta.unit}</span>
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-[11px] font-bold text-[var(--hud-muted)]">
                  {meta.blurb}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-[var(--hud-muted)]/60 transition-transform group-hover:translate-x-0.5" />
            </button>
          </li>
        );
      })}
    </ul>
  );

  if (drawer) {
    return (
      <div className={`flex flex-col gap-4 ${className}`}>
        <section data-tour="tools" aria-label="Clinical tools">
          {tools}
        </section>
        <section
          className="rounded-[1.25rem] bg-white/45 px-4 pb-4 pt-3.5"
          aria-label="About the patient"
        >
          {identity}
        </section>
      </div>
    );
  }

  return (
    <nav className={`case-float-panel flex flex-col ${className}`} aria-label="Case workspace">
      <section className="px-4 pb-3.5 pt-4">
        {identity}
        <VitalsMonitor
          game={game}
          feed={vitalsFeed}
          stability={stability}
          announce={announceVitals}
          className="mt-3"
        />
        {stability.guidance && (
          <StabilityPrompt
            guidance={stability.guidance}
            onViewTreatments={onViewTreatments}
            onHide={stability.hideGuidance}
            className="mt-2.5"
          />
        )}
      </section>

      <section className="border-t border-white/60 px-3 pb-2.5 pt-2.5" data-tour="tools">
        <p className="px-1.5 pb-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[var(--hud-muted)]">
          Case tools
        </p>
        {tools}
      </section>
    </nav>
  );
}
