import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { getTopic } from "@/features/anatomy-lab/histology/content";
import { HistologyTopicPage } from "@/features/anatomy-lab/histology/ui/pages";

export const Route = createFileRoute("/labs/anatomy/histology/topics/$topicId")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: ({ params }) => ({
    meta: [{ title: `${getTopic(params.topicId)?.title ?? "Topic"} · Histology Lab | Medley` }],
  }),
  component: TopicRoute,
});

function TopicRoute() {
  const { topicId } = Route.useParams();
  return (
    <StudyApp view="labs">
      <HistologyTopicPage topicId={topicId} />
    </StudyApp>
  );
}
