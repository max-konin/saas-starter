# @repo/web

TanStack Start front end for the SaaS starter: browse tenants and manage their
members.

## Commands

```bash
bun run dev              # vite dev server on :3000
bun run build            # production build into .output/
bun run start            # bun .output/server/index.mjs
bun run storybook        # component workshop on :6006
bun run build-storybook
bun run check-types
bun run lint
```

End-to-end tests live in `apps/e2e` — they start this app and the API
themselves. `HydrationMarker` in the root route exists for them: it sets
`<body data-hydrated="true">` once React has attached its handlers, which is
the only way to tell a server-rendered page apart from an interactive one.

`/api/health` answers with the runtime info and is safe to point a load
balancer at.

The API must be running (`bun run dev` in `apps/backend`) and seeded
(`bun run db:seed`). Point the app at it with `API_URL`; it defaults to
`http://localhost:3001`.

## Authentication

There is none yet. `src/shared/auth/personas.ts` lists the seeded fixture users
and the switcher in the header writes the chosen one to a `demo_user_id` cookie;
`client.server.ts` sends that id as `x-user-id`, which the API's header stub
accepts. Switching persona is how the authorization rules get exercised.

Which tenant a request acts within comes from the route: the API scopes its
member endpoints to the caller's tenant rather than to a path segment, so
`/tenants/$tenantId` sends that id as `x-tenant-id`. Opening a tenant you do not
belong to gets a 403 from the API, which the page reports as such.

The console evaluates the predicates from `@repo/policies` to decide which
controls to offer — the role select, the remove button, the add form all follow
the same rules the API enforces. It gets the viewer's role by finding itself in
the member list it already loaded, which is why there is no `/me` endpoint yet.

## Layout

```
src/
  start.ts                      global Start config: default SSR mode, request middleware
  router.tsx                    router factory + Register declaration (types come from here)
  routes/                       routing only: path, SSR mode, loader wiring, component
    __root.tsx                  the whole <html> document — full-document SSR
    index.tsx
    tenants/$tenantId.tsx
    api/health.ts               server route (raw HTTP contract)
  pages/                        one flat folder per page
    tenants-page/
      TenantsPage.tsx
      loader.ts
      ui/TenantsTable.tsx
    tenant-members-page/
      MembersPage.tsx
      loader.ts
      useMemberMutations.ts
      ui/MembersTable.tsx
      ui/MemberRow.tsx
      ui/AddMemberForm.tsx
  modules/tenants/functions.ts  server functions for the tenants context
  modules/tenants/queries.ts    query keys and query options for that context
  components/                   genuinely shared components
  components/ui/                Chakra CLI snippets — generated, then owned
  theme/system.ts               design tokens — the palette and type scale
  shared/                       identity, API client, validator
.storybook/                     Storybook config, with its own vite config
```

Routes are file-based: adding `src/routes/thing.tsx` regenerates
`src/routeTree.gen.ts` and makes `/thing` type-safe everywhere (`Link`,
`useNavigate`, `useSearch`). The generated file is committed.

**A route file holds routing decisions and nothing else** — the path, the SSR
mode, the loader wiring, which component renders. The page itself lives in a
flat folder under `pages/`, together with its loader and the components only it
uses. Anything used by two pages moves out: shared UI to `components/`, server
functions to the context they belong to under `modules/`.

Because the route file imports the page, the page cannot import `Route` back
from it. It reads the same route by id instead:

```tsx
const route = getRouteApi("/tenants/$tenantId");
```

which is the same object with the same types.

## UI

Chakra UI v3. There is no separate UI package: with one consuming app it buys an
import boundary and two more build tasks, and nothing else. Components live in
`src/components`, and the day a second app needs them, that directory is what
gets extracted.

Design tokens live in `src/theme/system.ts` and nowhere else — the brand palette,
its semantic slots (what `colorPalette="brand"` resolves to in each colour mode)
and the type scale.

`src/components/ui/` holds Chakra CLI snippets:

```bash
bunx @chakra-ui/cli snippet list           # the 60 available
bunx @chakra-ui/cli snippet add tooltip    # add one when you need it
```

They are generated once and then owned — `provider.tsx` is pointed at our
`system` instead of Chakra's `defaultSystem`, and the upstream `"use client"`
markers are dropped because this app has no RSC boundary. Add a snippet when a
component needs one, not preemptively; everything Chakra exports directly
(`Card`, `DataList`, `Badge`, …) is used from the package as-is.

Both the app and Storybook mount `Provider`, so a component looks the same in
isolation as it does in place. Storybook's toolbar pins the colour mode with
`forcedTheme`, so every story can be checked in both.

Emotion's styles are server-rendered along with the markup — the page arrives
styled, with no flash. The colour-mode class is written onto `<html>` before
hydration, which is why the root route sets `suppressHydrationWarning` there.

Stories sit next to the component they describe (`PageHeader.stories.tsx`).
Storybook runs on its own `.storybook/vite.config.ts`: the Start plugin and the
deployment preset would otherwise try to build a server around every story.

## Data

TanStack Query is the data layer; the router owns routing. They meet in
`router.tsx`, where one `QueryClient` is created, handed to the router as
context, and wired to SSR with `setupRouterSsrQueryIntegration` — what the
server fetched is dehydrated into the payload and hydrated in the browser, so
the first render costs no extra request.

```
loader        context.queryClient.ensureQueryData(membersQueryOptions(id))   primes the cache
component     useSuspenseQuery(membersQueryOptions(id))                      reads it, stays subscribed
mutation      invalidateQueries({ queryKey: tenantKeys.members(id) })        refreshes exactly that
```

Keys are built by one factory per context (`modules/<context>/queries.ts`) and
are hierarchical, so a mutation can state what it changed rather than which
screens to refresh: `tenantKeys.all` reaches everything, `tenantKeys.members(id)`
reaches one list. Switching persona is the widest statement of all — every
answer in the cache was given to the previous identity, so the switcher
invalidates the lot.

Writes live in a hook next to the page (`useMemberMutations`). The role change
is optimistic: a native `<select>` moves the moment it is clicked, so the new
role is written into the cache immediately and rolled back if the API refuses.
The other two just invalidate — there is nothing to show early about a row that
is about to disappear.

Queries do not retry (`router.tsx`): the failures here are the API's declared
refusals — 401, 403, 404, 409 — and none of them get better by asking again.

Every call into the API goes through `runBackend(effect, { name, tenantId })`,
which runs it inside a span named after the operation. That span is the root of
the trace: the API client writes it into the request as a `traceparent` header,
so a slow page can be answered from the trace rather than guessed at — network,
authorization, or one statement in Postgres. The runtime that owns the
exporter lives in `shared/observability/telemetry.server.ts` and is built once,
lazily, because a batching exporter has to outlive a single request. Browser
telemetry is deliberately absent: the trace starts at the server function, and
an OpenTelemetry SDK is not worth the client bundle here.

## Conventions

**Everything is isomorphic by default.** Route loaders run on the server during
SSR _and_ in the browser on client navigation. Server-only work does not go in
a loader — it goes behind one of these boundaries:

| Boundary                                    | Use                                                                |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `createServerFn()`                          | typed RPC; the client build replaces the handler with a fetch stub |
| `*.server.ts`                               | module the client build refuses to link                            |
| `*.client.ts`                               | module the server build refuses to link                            |
| `createClientOnlyFn` / `createIsomorphicFn` | per-function escape hatch when a file must be linked in both       |

The import protection is enforced at build time, not by convention: a route
that reaches a `.server.ts` module outside a server function fails `bun run build`.

**Server functions are public endpoints.** Each one validates its own input
with the contract's schemas. Authorization is NOT repeated in them — it lives in
the API behind the contract, and refusals come back as tagged errors. A route's
`beforeLoad` guard is navigation UX, not the data boundary.

**Env** is read inside handlers, never at module scope — a module-scope read is
baked in at build time and is `undefined` on request-scoped runtimes. Only
`VITE_`-prefixed variables reach the client bundle; see `.env.example`.

**Per-route SSR** is declared on the route itself with `ssr`: `true` (default),
`"data-only"` (loader on the server, component in the browser) or `false`.
Children may only be more restrictive than their parent. The default for all
routes is set in `src/start.ts`.

**Search params** are validated per route with `validateSearch`, using
`Schema.toStandardSchemaV1(...)` from Effect Schema — the same schema language
as the API contract, and synchronous for synchronous schemas, which is what
route matching requires. `Schema.catchDecoding` makes a hand-edited URL fall
back to a default instead of erroring the route; `stripSearchParams` keeps
defaults out of the address bar. Loaders read them through `loaderDeps`, which
is what keys the loader cache.

**The API** is reached only from server functions, never from the browser:

```
browser → RPC stub (fetch) → server function → @repo/api-client → apps/backend
```

Identity never leaves the server, there is no CORS to arrange, and Effect stays
out of the client bundle (no Effect in it). `run.server.ts` translates
the contract's declared errors into router primitives — `NotFound` becomes
`notFound()`, the rest become a `BackendError` the route can branch on.

## Deployment target

The runtime is chosen in `vite.config.ts` and nowhere else — application code
is identical across targets:

```ts
nitro({ preset: process.env.DEPLOY_PRESET ?? "bun" });
```

`bun` matches the runtime the rest of this monorepo runs on. `DEPLOY_PRESET=node-server`,
`vercel`, `netlify`, `cloudflare-module` … build the same app for another host.
