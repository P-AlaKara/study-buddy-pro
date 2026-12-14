import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn, getGlobalStartContext } from "@tanstack/react-start";

import { RouteErrorFallback } from "./components/errors/error-boundary";
import { createAppQueryClient } from "./lib/query-client";
import { routeTree } from "./routeTree.gen";

/**
 * The Content-Security-Policy nonce for this page (see
 * src/server/http/security-headers.ts). TanStack puts it on the inline scripts
 * it renders. On the server it comes from the request context set in
 * src/server.ts; in the browser, from the csp-nonce meta tag TanStack renders,
 * so tags added after hydration carry it too.
 */
const getCspNonce = createIsomorphicFn()
  .server((): string | undefined => {
    try {
      const context = getGlobalStartContext() as { nonce?: unknown } | undefined;
      return typeof context?.nonce === "string" ? context.nonce : undefined;
    } catch {
      // Outside a request (e.g. while prerendering): no nonce.
      return undefined;
    }
  })
  .client(
    (): string | undefined =>
      document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.content || undefined,
  );

export const getRouter = () => {
  const queryClient = createAppQueryClient();
  const nonce = getCspNonce();

  const router = createRouter({
    routeTree,
    ...(nonce ? { ssr: { nonce } } : {}),
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Any route without its own errorComponent shows the shared fallback in
    // place of its outlet, so the surrounding layout stays usable.
    defaultErrorComponent: RouteErrorFallback,
  });

  return router;
};
