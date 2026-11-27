import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { PathwaysCatalogue } from "@/features/anatomy-lab/pathways/ui/pathways-catalogue";

export const Route = createFileRoute("/labs/anatomy/pathways/")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Pathways · Anatomy Lab | Medley" },
      { name: "description", content: "Guided anatomy pathways by body region." },
    ],
  }),
  component: () => (
    <StudyApp view="labs">
      <PathwaysCatalogue />
    </StudyApp>
  ),
});
