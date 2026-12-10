import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Target } from "lucide-react";
import { CompactAppBar } from "@/components/compact-bars";
import { isPathwayAvailable } from "../content/catalogue";
import { moduleStatus, pathwaySummary, stageStatus, STATUS_LABEL } from "../progress/model";
import { useProgress } from "../progress/use-progress";
import { isAuthoredModule, STAGE_META, STAGES, type PathwayDef } from "../schema";
import { moduleAction, pathwayAction } from "./progress-summary";
import { RegionGlyph } from "./region-glyph";
import { CountBar, PublicationPill, STAGE_ACCENT, StatusBadge } from "./shared";

export function PathwayDetails({ pathway: p }: { pathway: PathwayDef }) {
  const { doc } = useProgress();
  const pp = doc.pathways[p.id];
  const summary = pathwaySummary(p, pp);
  const action = pathwayAction(p, pp);

  return (
    <div className="space-y-8">
      <CompactAppBar
        back={
          <Link
            to="/labs/anatomy/pathways"
            aria-label="Back to all pathways"
            className="compact-icon-button"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
        }
        title={p.title}
        centred
      />
      <Link
        to="/labs/anatomy/pathways"
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline max-lg:hidden"
      >
        <ArrowLeft size={15} /> All pathways
      </Link>

      <header className="clay-card flex flex-col gap-6 bg-lavender-soft p-6 md:flex-row md:p-8">
        <span className="flex h-44 w-32 shrink-0 items-center justify-center self-center rounded-3xl bg-card/85 shadow-[inset_0_2px_1px_var(--card)]">
          <RegionGlyph region={p.illustration} className="h-40" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">
              Pathway · {p.regionLabel}
            </span>
            <PublicationPill status={p.status} />
          </div>
          <h1 className="mt-2 font-display text-3xl font-black md:text-4xl">{p.title}</h1>
          <p className="mt-3 max-w-2xl text-base text-ink-soft">{p.overview}</p>
          <div className="mt-5 grid max-w-md gap-3">
            <CountBar
              done={summary.completedModules}
              total={summary.availableModules}
              label="Available modules completed"
            />
          </div>
          {action.moduleId && (
            <Link
              to="/labs/anatomy/pathways/$pathwayId/$moduleId"
              params={{ pathwayId: p.id, moduleId: action.moduleId }}
              className="clay-button mt-6 inline-flex items-center gap-2 bg-primary px-6 py-3 text-sm font-black text-primary-foreground"
            >
              {action.label} <ArrowRight size={16} />
            </Link>
          )}
          {summary.plannedModules > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              {summary.availableModules} of {p.modules.length} modules are available so far.
              Completing them does not cover the whole region yet.
            </p>
          )}
        </div>
      </header>

      {p.outcomes.length > 0 && (
        <section aria-labelledby="outcomes-h" className="rounded-[24px] bg-card p-6">
          <h2 id="outcomes-h" className="flex items-center gap-2 font-display text-xl font-black">
            <Target size={19} className="text-primary" /> Learning outcomes
          </h2>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {p.outcomes.map((o) => (
              <li key={o} className="flex gap-2 text-sm text-ink-soft">
                <Check size={16} className="mt-0.5 shrink-0 text-mint" aria-hidden />
                {o}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="journey-h">
        <h2 id="journey-h" className="font-display text-2xl font-black">
          Modules
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A suggested order down the limb — open any available module in any order.
        </p>
        {!isPathwayAvailable(p) && (
          <p className="mt-4 text-sm text-muted-foreground">This pathway has no modules yet.</p>
        )}
        <ol className="relative mt-5 space-y-4 before:absolute before:bottom-6 before:left-[19px] before:top-6 before:border-l-2 before:border-dashed before:border-border">
          {p.modules.map((m, i) => {
            if (!isAuthoredModule(m))
              return (
                <li key={m.id} className="relative flex gap-4">
                  <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-border bg-background text-sm font-black text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="flex-1 rounded-[22px] border-2 border-dashed border-border bg-card/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-black text-ink-soft">{m.title}</h3>
                      <PublicationPill status="planned" />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
                  </div>
                </li>
              );
            const mp = pp?.modules[m.id];
            const status = moduleStatus(m, mp);
            return (
              <li key={m.id} className="relative flex gap-4">
                <span
                  className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-black ${status === "completed" ? "bg-mint text-[oklch(0.25_0.05_160)]" : "bg-primary text-primary-foreground"}`}
                  aria-hidden
                >
                  {status === "completed" ? <Check size={18} strokeWidth={3} /> : i + 1}
                </span>
                <article className="clay-card relative flex-1 bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-black">
                      <Link
                        to="/labs/anatomy/pathways/$pathwayId/$moduleId"
                        params={{ pathwayId: p.id, moduleId: m.id }}
                        className="after:absolute after:inset-0 after:rounded-[24px] hover:underline"
                      >
                        <span className="sr-only">Module {i + 1}: </span>
                        {m.title}
                      </Link>
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <PublicationPill status={m.status} />
                      <StatusBadge status={status} />
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{m.description}</p>
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label="Stages">
                    {STAGES.map((k) => {
                      const st = stageStatus(m, mp, k);
                      return (
                        <li
                          key={k}
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold"
                          style={{ background: STAGE_ACCENT[k].soft, color: STAGE_ACCENT[k].ink }}
                        >
                          {st === "completed" && <Check size={13} strokeWidth={3} aria-hidden />}
                          {STAGE_META[k].label}
                          <span className="sr-only">: {STATUS_LABEL[st]}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-muted-foreground">
                      {m.objectives.length} objectives
                      {m.estimatedMinutes ? ` · about ${m.estimatedMinutes} min` : ""}
                    </span>
                    <span className="relative z-10 inline-flex items-center gap-1 text-sm font-black text-primary">
                      {moduleAction(m, pp)} <ArrowRight size={15} />
                    </span>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
