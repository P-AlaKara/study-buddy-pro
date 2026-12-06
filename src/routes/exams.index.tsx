import { createFileRoute } from "@tanstack/react-router";
import { ExamHome } from "@/features/exam-generator/exam-home";

export const Route = createFileRoute("/exams/")({
  head: () => ({
    meta: [
      { title: "Exam Generator | Jua" },
      {
        name: "description",
        content: "Upload notes and slides to generate a practice exam.",
      },
      { property: "og:title", content: "Exam Generator | Jua" },
      {
        property: "og:description",
        content: "Upload notes and slides to generate a practice exam.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ExamHome,
});
