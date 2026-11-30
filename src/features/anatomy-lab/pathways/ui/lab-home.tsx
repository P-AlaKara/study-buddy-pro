import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Box,
  Compass,
  Microscope,
  PersonStanding,
  Route as RouteIcon,
} from "lucide-react";
import { PATHWAYS, isPathwayAvailable } from "../content/catalogue";
import { useProgress } from "../progress/use-progress";
import { continueLearning } from "./progress-summary";
import { RegionGlyph } from "./region-glyph";
import { PathwayCard } from "./pathway-card";
import { STAGE_META } from "../schema";

/**
 * Anatomy Lab home: guided pathways first, Free Anatomy Exploration and the Histology Lab always
 * one click away. Embryology and a Practice Centre are not shown because they do not exist yet.
 */
export function AnatomyLabHome() {
  const { doc, loaded } = useProgress();
  const resume = loaded ? continueLearning(doc) : null;
  const available = PATHWAYS.filter(isPathwayAvailable);
  const plannedCount = PATHWAYS.length - available.length;

  return (
    <div className="space-y-10">
      <header>
        <div className="flex items-center gap-2 text-xs font-black uppercase text-ink-soft">
          <PersonStanding size={17} className="text-lavender" />
          Labs · Anatomy
        </div>
        <h1 className="mt-3 font-display text-3xl font-black md:text-5xl">Anatomy Lab</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground md:text-lg">
          Learn anatomy by doing: guided pathways take you from discovery to independent recall, and
          the 3D explorer lets you investigate freely whenever you like.
        </p>
      </header>

      {resume && (
        <section
          aria-labelledby="continue-heading"
          className="clay-card bg-lavender-soft p-6 md:p-7"
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2
                id="continue-heading"
                className="text-xs font-black uppercase tracking-wider text-ink-soft"
              >
                Continue learning
              </h2>
              <p className="mt-2 font-display text-2xl font-black">{resume.module.title}</p>
              <p className="mt-1 text-sm font-semibold text-ink-soft">
                {resume.pathway.title} · {STAGE_META[resume.stage].label} · {resume.stepTitle}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {resume.completedModules} of {resume.availableModules} available module
                {resume.availableModules === 1 ? "" : "s"} completed in this pathway
              </p>
            </div>
            <Link
              to="/labs/anatomy/learn/$pathwayId/$moduleId"
              params={{ pathwayId: resume.pathway.id, moduleId: resume.module.id }}
              search={{ stage: resume.stage, step: resume.stepId }}
              className="clay-button inline-flex shrink-0 items-center justify-center gap-2 bg-primary px-6 py-3 text-sm font-black text-primary-foreground"
            >
              Resume: {resume.stepTitle}
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}

      <section aria-labelledby="pathways-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-ink-soft">
              <RouteIcon size={15} /> Guided pathways
            </div>
            <h2 id="pathways-heading" className="mt-1 font-display text-2xl font-black md:text-3xl">
              Learn a region step by step
            </h2>
          </div>
          <Link
            to="/labs/anatomy/pathways"
            className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
          >
            Browse all pathways <ArrowRight size={15} />
          </Link>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {available.map((p) => (
            <li key={p.id} className="flex">
              <PathwayCard pathway={p} progress={doc.pathways[p.id]} featured />
            </li>
          ))}
          <li className="flex">
            <div className="flex w-full flex-col justify-between rounded-[24px] border-2 border-dashed border-border bg-card/60 p-6">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                  Coming later
                </p>
                <p className="mt-2 font-display text-xl font-black text-ink-soft">
                  {plannedCount} more pathways planned
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Upper limb, thorax, abdomen and pelvis, head and neck, back, and neuroanatomy.
                  They open as their modules are written and reviewed.
                </p>
              </div>
              <Link
                to="/labs/anatomy/pathways"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline"
              >
                See the catalogue <ArrowRight size={15} />
              </Link>
            </div>
          </li>
        </ul>
      </section>

      <section aria-labelledby="histology-heading">
        <Link
          to="/labs/anatomy/histology"
          className="clay-card flex flex-col gap-5 bg-pink-soft p-6 sm:flex-row sm:items-center"
        >
          <span className="flex size-20 shrink-0 items-center justify-center rounded-3xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
            <Microscope size={38} className="text-pink" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-ink-soft">
              <Microscope size={15} /> Virtual microscopy
            </div>
            <h2 id="histology-heading" className="mt-1 font-display text-2xl font-black">
              Histology Lab
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Pan and zoom real micrographs, explore annotated structures, compare tissues side by
              side and practise recognising them — from epithelia, connective tissues, muscle and
              nerve to a first set of organs.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
            Open lab <ArrowRight size={16} />
          </span>
        </Link>
      </section>

      <section aria-labelledby="explore-heading">
        <Link
          to="/labs/anatomy/explore"
          className="clay-card flex flex-col gap-5 bg-blue-soft p-6 sm:flex-row sm:items-center"
        >
          <span className="flex size-20 shrink-0 items-center justify-center rounded-3xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
            <RegionGlyph region="lower-limb" tint="var(--blue)" className="h-16" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-ink-soft">
              <Box size={15} /> Free Anatomy Exploration
            </div>
            <h2 id="explore-heading" className="mt-1 font-display text-2xl font-black">
              3D Explorer
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Explore the whole body by region, system or search: peel back layers, isolate
              structures and follow related anatomy. No sequence, no tracking.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
            <Compass size={16} /> Open explorer <ArrowRight size={16} />
          </span>
        </Link>
      </section>
    </div>
  );
}
