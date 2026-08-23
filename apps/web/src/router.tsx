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
  silenceQueryStreamEndError(router);

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}

/** An empty dehydrated cache — hydrating it changes nothing. */
const emptyDehydratedState = { queries: [], mutations: [] };

/**
 * Workaround for @tanstack/router-ssr-query-core (1.169.1, current): its
 * client-side hydrate loop calls `hydrate(client, value)` *before* checking the
 * stream's `done` flag, so the final read — `{ done: true, value: undefined }` —
 * throws "Cannot read properties of undefined (reading 'mutations')" and is
 * logged as an error on every single page load.
 *
 * Everything is hydrated by then, so the only damage is the noise. Handing the
 * loop an empty state on `done` keeps the console honest. Delete this once the
 * upstream loop checks `done` first.
 */
function silenceQueryStreamEndError(router: {
  options: { hydrate?: (dehydrated: never) => unknown };
}) {
  const hydrate = router.options.hydrate as
    | ((dehydrated: { readonly queryStream?: unknown }) => unknown)
    | undefined;

  if (!hydrate) {
    return;
  }

  const patched = (dehydrated: { readonly queryStream?: ReadableStream }) => {
    const stream = dehydrated.queryStream;

    if (!stream) {
      return hydrate(dehydrated);
    }

    return hydrate({
      ...dehydrated,
      queryStream: {
        getReader: () => {
          const reader = stream.getReader();

          return {
            read: () =>
              reader
                .read()
                .then((result) =>
                  result.done ? { done: true, value: emptyDehydratedState } : result,
                ),
          };
        },
      },
    });
  };

  router.options.hydrate = patched as unknown as (dehydrated: never) => unknown;
}
