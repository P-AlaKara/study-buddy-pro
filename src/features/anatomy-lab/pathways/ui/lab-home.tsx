import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Box,
  Compass,
  Microscope,
  Route as RouteIcon,
  ScanEye,
  type LucideIcon,
} from "lucide-react";
import { PATHWAYS, isPathwayAvailable } from "../content/catalogue";
import { useProgress } from "../progress/use-progress";
import { continueLearning } from "./progress-summary";
import { RegionGlyph } from "./region-glyph";
import { PathwayCard } from "./pathway-card";
import { STAGE_META } from "../schema";

/** Phones and tablets: every part of the lab one tap away, above the pathways. */
const COMPACT_TILES: {
  to:
    | "/labs/anatomy/explore"
    | "/labs/anatomy/pathways"
    | "/labs/anatomy/histology"
    | "/labs/anatomy/histology/practice";
  title: string;
  text: string;
  icon: LucideIcon;
  tone: string;
  ink: string;
}[] = [
  {
    to: "/labs/anatomy/explore",
    title: "3D Explorer",
    text: "Any structure, any angle",
    icon: Box,
    tone: "bg-blue-soft",
    ink: "text-blue",
  },
  {
    to: "/labs/anatomy/pathways",
    title: "Guided learning",
    text: "A region, step by step",
    icon: RouteIcon,
    tone: "bg-lavender-soft",
    ink: "text-primary",
  },
  {
    to: "/labs/anatomy/histology",
    title: "Histology Lab",
    text: "Real micrographs",
    icon: Microscope,
    tone: "bg-pink-soft",
    ink: "text-pink",
  },
  {
    to: "/labs/anatomy/histology/practice",
    title: "Test yourself",
    text: "Recognise tissues unaided",
    icon: ScanEye,
    tone: "bg-mint-soft",
    ink: "text-mint",
  },
];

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
        <h1 className="font-display text-3xl font-black md:text-5xl">Anatomy Lab</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground md:text-lg">
          Guided pathways teach each region step by step, from first look to recall. The 3D explorer
          lets you study any structure freely.
        </p>
      </header>

      <nav aria-label="Anatomy Lab" className="grid grid-cols-2 gap-3 sm:gap-4 lg:hidden">
        {COMPACT_TILES.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`clay-card flex min-h-[132px] flex-col justify-between gap-3 p-4 ${t.tone}`}
          >
            <span className="flex size-12 items-center justify-center rounded-2xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
              <t.icon size={24} className={t.ink} aria-hidden />
            </span>
            <span>
              <span className="block font-display text-lg font-black leading-tight">{t.title}</span>
              <span className="mt-0.5 block text-xs font-semibold text-ink-soft">{t.text}</span>
            </span>
          </Link>
        ))}
      </nav>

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

      <section aria-labelledby="histology-heading" className="max-lg:hidden">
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
              side and practise identifying them. Covers the basic tissues and a first set of
              organs.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
            Open lab <ArrowRight size={16} />
          </span>
        </Link>
      </section>

      <section aria-labelledby="explore-heading" className="max-lg:hidden">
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
