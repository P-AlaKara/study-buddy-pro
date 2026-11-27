import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { findModule, findPathway } from "@/features/anatomy-lab/pathways/content/catalogue";
import { isModuleAvailable } from "@/features/anatomy-lab/pathways/progress/model";
import { STAGES, type StageKey } from "@/features/anatomy-lab/pathways/schema";
import { ContentUnavailable } from "@/features/anatomy-lab/pathways/ui/content-unavailable";

// The workspace (and the Three.js renderer) load only when a lesson opens.
const GuidedWorkspace = lazy(
  () => import("@/features/anatomy-lab/pathways/ui/workspace/guided-workspace"),
);

type LearnSearch = { stage?: StageKey; step?: string };

export const Route = createFileRoute("/labs/anatomy/learn/$pathwayId/$moduleId")({
  validateSearch: (search: Record<string, unknown>): LearnSearch => {
    const stage = search["stage"];
    const step = search["step"];
    return {
      ...(typeof stage === "string" && (STAGES as string[]).includes(stage)
        ? { stage: stage as StageKey }
        : {}),
      ...(typeof step === "string" && /^[a-z0-9-]{1,80}$/.test(step) ? { step } : {}),
    };
  },
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      {
        title: `${findModule(params.pathwayId, params.moduleId)?.title ?? "Lesson"} · Anatomy Lab | Medley`,
      },
    ],
  }),
  component: LearnPage,
});

function LearnPage() {
  const { pathwayId, moduleId } = Route.useParams();
  const { stage, step } = Route.useSearch();
  const navigate = useNavigate();
  const pathway = findPathway(pathwayId);
  const module = findModule(pathwayId, moduleId);
  if (!pathway || !module || !isModuleAvailable(module))
    return (
      <StudyApp view="labs">
        <ContentUnavailable kind="module" pathwayId={pathway?.id} />
      </StudyApp>
    );
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center bg-background">
          <div className="flex items-center gap-3 text-sm font-extrabold text-muted-foreground">
            <Loader2 size={20} className="animate-spin text-primary" />
            Loading the lesson…
          </div>
        </div>
      }
    >
      <GuidedWorkspace
        pathway={pathway}
        module={module}
        {...(stage ? { initialStage: stage } : {})}
        {...(step ? { initialStep: step } : {})}
        onExit={(to) =>
          to === "pathway"
            ? void navigate({ to: "/labs/anatomy/pathways/$pathwayId", params: { pathwayId } })
            : void navigate({
                to: "/labs/anatomy/pathways/$pathwayId/$moduleId",
                params: { pathwayId, moduleId },
              })
        }
        onOpenModule={(id) =>
          void navigate({
            to: "/labs/anatomy/pathways/$pathwayId/$moduleId",
            params: { pathwayId, moduleId: id },
          })
        }
      />
    </Suspense>
  );
}
