import { createFileRoute, notFound } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";
import { HistologyLanding } from "@/features/anatomy-lab/histology/ui/pages";

export const Route = createFileRoute("/labs/anatomy/histology/")({
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Histology Lab · Anatomy Lab | Jua" },
      {
        name: "description",
        content:
          "Study normal histology on a virtual microscope: labelled micrographs, tissue comparisons and identification practice.",
      },
    ],
  }),
  component: () => (
    <StudyApp view="labs">
      <HistologyLanding />
    </StudyApp>
  ),
});
