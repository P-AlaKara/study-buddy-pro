import { createRouter } from "@tanstack/react-router";

import { RouteErrorFallback } from "./components/errors/error-boundary";
import { createAppQueryClient } from "./lib/query-client";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = createAppQueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Any route without its own errorComponent shows the shared fallback in
    // place of its outlet, so the surrounding layout stays usable.
    defaultErrorComponent: RouteErrorFallback,
  });

  return router;
};
