import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { AnatomyLabHome } from "@/features/anatomy-lab/pathways/ui/lab-home";

export const Route = createFileRoute("/labs/anatomy/")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Anatomy Lab · Labs | Medley" },
      {
        name: "description",
        content:
          "Guided anatomy pathways from discovery to independent recall, and a free 3D explorer of the human body.",
      },
    ],
  }),
  component: () => (
    <StudyApp view="labs">
      <AnatomyLabHome />
    </StudyApp>
  ),
});
