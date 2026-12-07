import { createFileRoute } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { LandingPage } from "@/features/marketing/landing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jua | Study medicine through practice" },
      {
        name: "description",
        content:
          "Clinical cases, OSCE practice, anatomy and histology labs, flashcards, practice exams from your notes and USMLE coaching for medical students.",
      },
      { property: "og:title", content: "Jua | Study medicine through practice" },
      {
        property: "og:description",
        content:
          "Clinical cases, OSCE practice, anatomy and histology labs, flashcards, practice exams from your notes and USMLE coaching for medical students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeRoute,
});

// Signed-out visitors get the marketing landing page; signed-in students and
// coaches get their study space. The root guard keeps "/" reachable for both.
function HomeRoute() {
  const { user } = Route.useRouteContext();
  return user ? <StudyApp view="home" /> : <LandingPage />;
}
