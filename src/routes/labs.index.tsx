import { createFileRoute } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { LabsHub } from "@/features/labs/labs-hub";

// No labs.tsx layout on purpose: the hub and lab home pages sit in the study shell, while
// immersive views (labs.anatomy.explore.tsx, labs.anatomy.learn.*) are full-viewport, outside it.
export const Route = createFileRoute("/labs/")({
  head: () => ({
    meta: [
      { title: "Labs | Jua" },
      {
        name: "description",
        content:
          "Interactive anatomy and histology labs for medical students. Pathology and pharmacology labs are coming soon.",
      },
    ],
  }),
  component: () => (
    <StudyApp view="labs">
      <LabsHub />
    </StudyApp>
  ),
});
