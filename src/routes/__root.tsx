import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  redirect,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import nunitoLatin from "../assets/fonts/nunito-latin.woff2?url";
import nunitoSansLatin from "../assets/fonts/nunito-sans-latin.woff2?url";
import { FeedbackWidget } from "../components/feedback-widget";
import { IssueReportWidget } from "../components/issue-report-widget";
import { AppToaster } from "@/components/app-toaster";
import { AppErrorBoundary, RootErrorFallback } from "@/components/errors/error-boundary";
import { AuthProvider } from "@/features/auth/auth-context";
import { getSession } from "@/features/auth/auth.functions";
import { configureErrorLogging, logError } from "@/lib/errors/log";
import { installGlobalErrorHandlers } from "@/lib/global-error-handlers";
import { onSessionExpired } from "@/lib/notify";
import { migrateLegacyStorageKeys } from "@/lib/storage-migration";

// Before anything renders: carry browser storage over from the app's former name.
migrateLegacyStorageKeys();

const SITE_URL = "https://jualearn.com";

// Reachable while signed out. Signed-in users are sent home from the first
// three; the emailed-link pages stay open to them (a reset from a signed-in
// browser is legitimate and signs every session out anyway).
const SIGNED_OUT_ONLY_PATHS = new Set(["/login", "/register", "/forgot-password"]);
const PUBLIC_PATHS = new Set([...SIGNED_OUT_ONLY_PATHS, "/reset-password", "/verify-email"]);

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Single gate for the whole app: sign in once, access everything. The public
  // landing page and the auth routes (login/register) are reachable while signed
  // out; every other route redirects to /login. Signed-in users are bounced away
  // from the auth pages, but keep "/" — it serves their study space.
  beforeLoad: async ({ location }) => {
    const isPublicPage = PUBLIC_PATHS.has(location.pathname);
    const isLanding = location.pathname === "/";
    let user: Awaited<ReturnType<typeof getSession>> = null;
    try {
      user = await getSession();
    } catch (error) {
      // Treat an unreachable session check as signed out, but record why:
      // repeated sign-outs with a healthy session usually start here.
      logError({ scope: "Root: session check", error });
      user = null;
    }
    if (!user && !isPublicPage && !isLanding) {
      // Remember where the user was going so sign-in can bring them back.
      const target = `${location.pathname}${location.searchStr ?? ""}`;
      throw redirect({ to: "/login", search: { redirect: target } });
    }
    if (user && SIGNED_OUT_ONLY_PATHS.has(location.pathname)) {
      throw redirect({ to: "/" });
    }
    return { user };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Jua | Study medicine through practice" },
      {
        name: "description",
        content:
          "Clinical cases, OSCE practice, labs and flashcards for medical students in Rwanda.",
      },
      { property: "og:title", content: "Jua" },
      {
        property: "og:description",
        content:
          "Clinical cases, OSCE practice, labs and flashcards for medical students in Rwanda.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Jua" },
      { property: "og:image", content: `${SITE_URL}/og-image.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Jua logo: jualearn.com" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE_URL}/og-image.png` },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      // Fonts are self-hosted (src/assets/fonts/fonts.css). Body text and
      // headings use the latin files on every page, so fetch them early.
      {
        rel: "preload",
        href: nunitoSansLatin,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: nunitoLatin,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: RootErrorFallback,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    configureErrorLogging({ verbose: import.meta.env.DEV });
    const uninstall = installGlobalErrorHandlers();
    // A server call reported an expired session: drop the cached identity so
    // the shell stops acting signed-in (the toast offers "Sign in").
    const unsubscribe = onSessionExpired(() => {
      void queryClient.invalidateQueries({ queryKey: ["auth"] });
    });
    return () => {
      uninstall();
      unsubscribe();
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <AppErrorBoundary scope="Feedback widget" fallback={() => null}>
          <FeedbackWidget />
        </AppErrorBoundary>
        <AppErrorBoundary scope="Issue report widget" fallback={() => null}>
          <IssueReportWidget />
        </AppErrorBoundary>
      </AuthProvider>
      <AppToaster />
    </QueryClientProvider>
  );
}
