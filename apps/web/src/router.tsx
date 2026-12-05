import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { RouteError } from "./components/RouteError";
import { RouteNotFound } from "./components/RouteNotFound";
import { routeTree } from "./routeTree.gen";

/**
 * One router, one query client, wired together.
 *
 * The router owns routing — which page, which loader, which error boundary —
 * and the query client owns the data those pages read and write. The loaders
 * prime the cache (`ensureQueryData`) so a page is server-rendered with its
 * data; the components read the same cache, so a mutation can update one list
 * without re-running every loader on the page.
 *
 * `setupRouterSsrQueryIntegration` dehydrates the cache into the SSR payload
 * and hydrates it in the browser: what the server fetched is what the first
 * render reads, with no second request.
 */
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // matches how often this data actually changes: a member list is not
        // refetched on every focus, but a mutation invalidates it explicitly
        staleTime: 30_000,
        // Failures here are the API's declared refusals — 401, 403, 404, 409.
        // None of them get better by asking again. Loosen this per query if one
        // ever talks to something flaky.
        retry: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
