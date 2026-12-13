import { createFileRoute } from "@tanstack/react-router";
import { VerifyEmailScreen } from "@/features/auth/verify-email-screen";

export const Route = createFileRoute("/verify-email")({
  head: () => ({
    meta: [
      { title: "Confirm your email | Jua" },
      // The page holds a one-time token: keep it out of search indexes and
      // out of any Referer header sent to third-party assets.
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: VerifyEmailScreen,
});
