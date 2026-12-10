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
    meta: [{ title: `${getTopic(params.topicId)?.title ?? "Topic"} · Histology Lab | Jua` }],
  }),
  component: TopicRoute,
});

function TopicRoute() {
  const { topicId } = Route.useParams();
  const found = !!getTopic(topicId);
  return (
    // Phones and tablets: the topic draws its own app bar (back + title).
    <StudyApp view="labs" focused={found} hideCompactFeedback={found}>
      <div className="compact-focus">
        <HistologyTopicPage topicId={topicId} />
      </div>
    </StudyApp>
  );
}
