import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { pathwaySummary, type PathwayProgress } from "../progress/model";
import { isPathwayAvailable } from "../content/catalogue";
import type { PathwayDef } from "../schema";
import { pathwayAction } from "./progress-summary";
import { RegionGlyph } from "./region-glyph";
import { PublicationPill } from "./shared";

const DIFFICULTY_LABEL = {
  introductory: "Introductory",
  intermediate: "Intermediate",
  advanced: "Advanced",
} as const;

export function PathwayCard({
  pathway: p,
  progress,
  featured,
}: {
  pathway: PathwayDef;
  progress: PathwayProgress | undefined;
  featured?: boolean;
}) {
  const available = isPathwayAvailable(p);
  const s = pathwaySummary(p, progress);
  const action = pathwayAction(p, progress);
  const meta = [
    p.regionLabel,
    ...p.systems.slice(0, 2),
    p.difficulty ? DIFFICULTY_LABEL[p.difficulty] : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (!available)
    return (
      <article className="flex w-full gap-4 rounded-[24px] border-2 border-dashed border-border bg-card/60 p-5">
        <span className="flex h-24 w-16 shrink-0 items-center justify-center rounded-2xl bg-muted/70">
          <RegionGlyph region={p.illustration} tint="var(--lavender-soft)" className="h-20" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-black text-ink-soft">{p.title}</h3>
            <PublicationPill status="planned" />
          </div>
          <p className="mt-1 text-xs font-bold text-muted-foreground">{meta}</p>
          <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
          <p className="mt-2 text-xs font-semibold text-muted-foreground">
            No modules available yet.
          </p>
        </div>
      </article>
    );

  return (
    <article
      className={`clay-card relative flex w-full flex-col p-6 ${featured ? "bg-lavender-soft" : "bg-card"}`}
    >
      <div className="flex gap-5">
        <span className="flex h-32 w-24 shrink-0 items-center justify-center rounded-3xl bg-card/85 shadow-[inset_0_2px_1px_var(--card)]">
          <RegionGlyph region={p.illustration} className="h-28" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display text-xl font-black md:text-2xl">
              <Link
                to="/labs/anatomy/pathways/$pathwayId"
                params={{ pathwayId: p.id }}
                className="after:absolute after:inset-0 after:rounded-[24px] hover:underline"
              >
                {p.title}
              </Link>
            </h3>
            <PublicationPill status={p.status} />
          </div>
          <p className="mt-1 text-xs font-bold text-ink-soft">{meta}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{p.description}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-ink-soft">
          {s.availableModules} of {p.modules.length} modules available · {s.completedModules}{" "}
          completed
        </p>
        {action.moduleId && (
          <Link
            to="/labs/anatomy/pathways/$pathwayId/$moduleId"
            params={{ pathwayId: p.id, moduleId: action.moduleId }}
            className="clay-button relative z-10 inline-flex items-center gap-1.5 bg-primary px-4 py-2 text-sm font-black text-primary-foreground"
          >
            {action.label} <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </article>
  );
}
