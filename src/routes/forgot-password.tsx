import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordScreen } from "@/features/auth/forgot-password-screen";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password | Jua" },
      { name: "description", content: "Get a link to choose a new Jua password." },
    ],
  }),
  component: ForgotPasswordScreen,
});
