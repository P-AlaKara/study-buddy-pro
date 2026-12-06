import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, Microscope } from "lucide-react";
import { BackLink, PageHeader, SectionHeader } from "@/components/page-header";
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
      <PageHeader
        back={<BackLink to="/labs">Labs</BackLink>}
        title="Anatomy Lab"
        description="Work through a body region in guided steps, or explore the 3D body on your own."
      />

      {resume && (
        <section
          aria-labelledby="continue-heading"
          className="clay-card bg-lavender-soft p-6 md:p-7"
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-ink-soft">Continue learning</p>
              <h2 id="continue-heading" className="mt-1 font-display text-2xl font-black">
                {resume.module.title}
              </h2>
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
              Resume
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}

      <section aria-labelledby="pathways-heading" className="space-y-4">
        <SectionHeader
          id="pathways-heading"
          title="Guided pathways"
          description="Learn a region step by step, from first look to recall without labels."
          action={
            <Link
              to="/labs/anatomy/pathways"
              className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
            >
              All pathways <ArrowRight size={15} />
            </Link>
          }
        />
        <ul className="grid gap-4 md:grid-cols-2">
          {available.map((p) => (
            <li key={p.id} className="flex">
              <PathwayCard pathway={p} progress={doc.pathways[p.id]} featured />
            </li>
          ))}
          <li className="flex">
            <div className="w-full rounded-[24px] border-2 border-dashed border-border bg-card/60 p-6">
              <div>
                <p className="font-display text-xl font-black text-ink-soft">
                  {plannedCount} more pathways planned
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Upper limb, thorax, abdomen and pelvis, head and neck, back, and neuroanatomy.
                  Each opens once its modules are written and reviewed.
                </p>
              </div>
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
            <h2 id="histology-heading" className="font-display text-2xl font-black">
              Histology Lab
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Pan and zoom real micrographs, view labelled structures, compare tissues and practise
              identifying them.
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
            <h2 id="explore-heading" className="font-display text-2xl font-black">
              3D Explorer
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Browse the whole body by region, system or search. Hide layers and isolate structures.
              Progress isn’t tracked here.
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
