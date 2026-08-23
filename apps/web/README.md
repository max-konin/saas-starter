# @repo/web

TanStack Start console. This is the base application shell — routing, SSR,
the server boundary and the deployment target are wired up; feature pages are
not written yet.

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

`/api/health` answers with the runtime info and is safe to point a load
balancer at.

## Layout

```
src/
  start.ts                      global Start config: default SSR mode, request middleware
  router.tsx                    router factory + Register declaration (types come from here)
  routes/
    __root.tsx                  the whole <html> document — full-document SSR
    index.tsx                   placeholder home route
    api/health.ts               server route (raw HTTP contract)
  shared/
    auth/session.server.ts      server-only session stub (cookie based)
    backend/client.server.ts    Effect API client, built per request
    backend/run.server.ts       runs a program and maps contract errors
    auth/auth-middleware.ts     server-function middleware providing context.session
    system/runtime.server.ts    server-only module
    system/functions.ts         createServerFn RPC boundary
  components/                   shared components, each with its stories file
  components/ui/                Chakra CLI snippets — generated, then owned
  theme/system.ts               design tokens — the palette and type scale
.storybook/                     Storybook config, with its own vite config
```

Routes are file-based: adding `src/routes/thing.tsx` regenerates
`src/routeTree.gen.ts` and makes `/thing` type-safe everywhere (`Link`,
`useNavigate`, `useSearch`). The generated file is committed.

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

**Server functions are public endpoints.** Each one validates its own input and
enforces its own authorization. A route's `beforeLoad` guard is navigation UX,
not the data boundary.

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
out of the client bundle (320 kB, no Effect in it). `run.server.ts` translates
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
