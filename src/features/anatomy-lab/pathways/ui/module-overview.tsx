import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Lightbulb,
  RotateCcw,
  Target,
} from "lucide-react";
import { CompactAppBar } from "@/components/compact-bars";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ATLAS_MANIFEST_URL, SUPPLEMENT_MANIFEST_URLS } from "../../config";
import { moduleStatus, resumeTarget, stageCounts, stageStatus } from "../progress/model";
import { recordReset } from "../progress/actions";
import { useProgress } from "../progress/use-progress";
import { STAGE_META, STAGES, type ModuleDef, type PathwayDef } from "../schema";
import { stepTitle } from "./progress-summary";
import { accentStyle, PublicationPill, STAGE_ACCENT, StatusBadge } from "./shared";

/** Prefetch the module's manifest and geometry packs once, only on a good connection. */
function usePrefetch(m: ModuleDef) {
  useEffect(() => {
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    if (conn?.saveData || /2g/.test(conn?.effectiveType ?? "")) return;
    const urls = [ATLAS_MANIFEST_URL, ...SUPPLEMENT_MANIFEST_URLS, ...m.prefetch];
    const links = urls.map((href) => {
      const l = document.createElement("link");
      l.rel = "prefetch";
      l.href = href;
      document.head.appendChild(l);
      return l;
    });
    return () => links.forEach((l) => l.remove());
  }, [m]);
}

export function ModuleOverview({
  pathway: p,
  module: m,
}: {
  pathway: PathwayDef;
  module: ModuleDef;
}) {
  const { doc, store } = useProgress();
  const mp = doc.pathways[p.id]?.modules[m.id];
  const status = moduleStatus(m, mp);
  const resume = resumeTarget(m, mp);
  const [resetDone, setResetDone] = useState(false);
  usePrefetch(m);

  return (
    <div className="space-y-8">
      <CompactAppBar
        back={
          <Link
            to="/labs/anatomy/pathways/$pathwayId"
            params={{ pathwayId: p.id }}
            aria-label="Back to the pathway"
            className="compact-icon-button"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
        }
        title={m.title}
        centred
      />
      <Link
        to="/labs/anatomy/pathways/$pathwayId"
        params={{ pathwayId: p.id }}
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline max-lg:hidden"
      >
        <ArrowLeft size={15} /> {p.title}
      </Link>

      <header className="clay-card bg-card p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-ink-soft">
            Module · {p.title}
          </span>
          <PublicationPill status={m.status} />
          <StatusBadge status={status} />
        </div>
        <h1 className="mt-2 font-display text-3xl font-black md:text-4xl">{m.title}</h1>
        <p className="mt-3 max-w-3xl text-base text-ink-soft">{m.description}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/labs/anatomy/learn/$pathwayId/$moduleId"
            params={{ pathwayId: p.id, moduleId: m.id }}
            search={{ stage: resume.stage, step: resume.stepId }}
            className="clay-button inline-flex items-center gap-2 bg-primary px-6 py-3 text-sm font-black text-primary-foreground"
          >
            {status === "not-started"
              ? "Begin module"
              : status === "completed"
                ? "Revisit module"
                : "Resume module"}
            <ArrowRight size={16} />
          </Link>
          {status === "in-progress" && (
            <span className="text-sm font-semibold text-ink-soft">
              Next: {STAGE_META[resume.stage].label} · {stepTitle(m, resume.stepId)}
            </span>
          )}
        </div>
        {m.preparation && (
          <p className="mt-5 flex gap-2 rounded-2xl bg-yellow-soft p-3 text-sm text-ink-soft">
            <Lightbulb size={17} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-extrabold">Suggested preparation (optional): </strong>
              {m.preparation}{" "}
              <Link to="/labs/anatomy/explore" className="font-extrabold underline">
                Open the 3D Explorer
              </Link>
            </span>
          </p>
        )}
      </header>

      <section aria-labelledby="obj-h" className="rounded-[24px] bg-card p-6">
        <h2 id="obj-h" className="flex items-center gap-2 font-display text-xl font-black">
          <Target size={19} className="text-primary" /> By the end you should be able to
        </h2>
        <ol className="mt-3 grid gap-2 md:grid-cols-2">
          {m.objectives.map((o, i) => (
            <li key={o.id} className="flex gap-3 text-sm text-ink-soft">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-xs font-black text-foreground">
                {i + 1}
              </span>
              {o.text}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stages-h">
        <h2 id="stages-h" className="font-display text-2xl font-black">
          Four stages
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter any stage directly. Completing a stage means you have worked through its required
          activities — not that you have mastered the region.
        </p>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {STAGES.map((k, i) => {
            const stage = m.stages.find((s) => s.key === k)!;
            const st = stageStatus(m, mp, k);
            const c = stageCounts(m, mp, k);
            const target = resumeTarget(m, mp, k);
            return (
              <li key={k} className="flex">
                <article
                  className="clay-card relative flex w-full flex-col p-5"
                  style={{ ...accentStyle(k), background: STAGE_ACCENT[k].soft }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className="text-xs font-black uppercase tracking-wider"
                        style={{ color: STAGE_ACCENT[k].ink }}
                      >
                        Stage {i + 1}
                      </span>
                      <h3 className="font-display text-2xl font-black">
                        <Link
                          to="/labs/anatomy/learn/$pathwayId/$moduleId"
                          params={{ pathwayId: p.id, moduleId: m.id }}
                          search={{ stage: k, step: target.stepId }}
                          className="after:absolute after:inset-0 after:rounded-[24px] hover:underline"
                        >
                          {STAGE_META[k].label}
                        </Link>
                      </h3>
                    </div>
                    <StatusBadge status={st} className="bg-card/80" />
                  </div>
                  <p className="mt-2 text-sm text-ink-soft">{STAGE_META[k].purpose}</p>
                  <p className="mt-1 text-sm text-ink-soft">{stage.summary}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <span className="text-xs font-extrabold text-ink-soft">
                      {c.done} of {c.total} required activities
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-sm font-black"
                      style={{ color: STAGE_ACCENT[k].ink }}
                    >
                      {st === "completed" ? "Revisit" : st === "in-progress" ? "Continue" : "Start"}
                      <ArrowRight size={15} />
                    </span>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      {status !== "not-started" && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-border bg-card/70 p-5">
          <div>
            <h2 className="font-display text-lg font-black">Start this module again</h2>
            <p className="text-sm text-muted-foreground">
              Clears your completed activities and resume point for this module only.
            </p>
            {resetDone && (
              <p role="status" className="mt-1 text-sm font-bold text-ink-soft">
                <Check size={14} className="mr-1 inline" aria-hidden />
                Module progress cleared.
              </p>
            )}
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                className="clay-button inline-flex items-center gap-1.5 bg-card px-4 py-2 text-sm font-black"
              >
                <RotateCcw size={15} /> Reset progress
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset “{m.title}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your completed activities and resume point for this module will be removed on
                  every device. Other modules are not affected. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep my progress</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    store.update(p.id, recordReset(m, new Date().toISOString()));
                    void store.flush();
                    setResetDone(true);
                  }}
                >
                  Reset module
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}
    </div>
  );
}
