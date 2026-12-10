import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { findModule, findPathway } from "@/features/anatomy-lab/pathways/content/catalogue";
import { isModuleAvailable } from "@/features/anatomy-lab/pathways/progress/model";
import { ContentUnavailable } from "@/features/anatomy-lab/pathways/ui/content-unavailable";
import { ModuleOverview } from "@/features/anatomy-lab/pathways/ui/module-overview";

export const Route = createFileRoute("/labs/anatomy/pathways/$pathwayId/$moduleId")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      {
        title: `${findModule(params.pathwayId, params.moduleId)?.title ?? "Module"} · Anatomy Lab | Jua`,
      },
    ],
  }),
  component: ModulePage,
});

function ModulePage() {
  const { pathwayId, moduleId } = Route.useParams();
  const pathway = findPathway(pathwayId);
  const module = findModule(pathwayId, moduleId);
  const available = !!pathway && !!module && isModuleAvailable(module);
  return (
    // Phones and tablets: the overview draws its own app bar (back + title).
    <StudyApp view="labs" focused={available} hideCompactFeedback={available}>
      {pathway && module && available ? (
        <div className="compact-focus">
          <ModuleOverview pathway={pathway} module={module} />
        </div>
      ) : (
        <ContentUnavailable
          kind="module"
          pathwayId={pathway?.id}
          plannedTitle={pathway?.modules.find((m) => m.id === moduleId)?.title}
        />
      )}
    </StudyApp>
  );
}
