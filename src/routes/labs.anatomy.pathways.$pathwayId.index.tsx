import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { findPathway } from "@/features/anatomy-lab/pathways/content/catalogue";
import { PathwayDetails } from "@/features/anatomy-lab/pathways/ui/pathway-details";
import { ContentUnavailable } from "@/features/anatomy-lab/pathways/ui/content-unavailable";

export const Route = createFileRoute("/labs/anatomy/pathways/$pathwayId/")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: ({ params }) => ({
    meta: [{ title: `${findPathway(params.pathwayId)?.title ?? "Pathway"} · Anatomy Lab | Jua` }],
  }),
  component: PathwayPage,
});

function PathwayPage() {
  const { pathwayId } = Route.useParams();
  const pathway = findPathway(pathwayId);
  return (
    // Phones and tablets: the page draws its own app bar (back + title).
    <StudyApp view="labs" focused={!!pathway} hideCompactFeedback={!!pathway}>
      {pathway ? (
        <div className="compact-focus">
          <PathwayDetails pathway={pathway} />
        </div>
      ) : (
        <ContentUnavailable kind="pathway" />
      )}
    </StudyApp>
  );
}
