import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/features/auth/auth-screen";
import { safeRedirectPath } from "@/features/auth/redirect";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = safeRedirectPath(search["redirect"]);
    return redirect ? { redirect } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in | Jua" },
      { name: "description", content: "Sign in to your Jua study space." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();
  return redirect ? (
    <AuthScreen mode="signin" redirectTo={redirect} />
  ) : (
    <AuthScreen mode="signin" />
  );
}
