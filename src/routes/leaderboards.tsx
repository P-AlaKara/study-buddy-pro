import { createFileRoute } from "@tanstack/react-router";
import { Leaderboards } from "@/components/gamification";
import { StudyApp } from "@/components/study-app";

export const Route = createFileRoute("/leaderboards")({
  head: () => ({
    meta: [
      { title: "Leaderboards | Jua" },
      {
        name: "description",
        content: "Leaderboards are coming soon to Jua.",
      },
    ],
  }),
  component: () => (
    <StudyApp view="leaderboards">
      <Leaderboards />
    </StudyApp>
  ),
});
