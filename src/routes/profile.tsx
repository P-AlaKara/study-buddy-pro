import { createFileRoute } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile | Jua" },
      { name: "description", content: "Your Jua account details, XP, level, streak and badges." },
      { property: "og:title", content: "Profile | Jua" },
      {
        property: "og:description",
        content: "Your Jua account details, XP, level, streak and badges.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <StudyApp view="profile" />,
});
