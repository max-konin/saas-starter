# saas-starter-lab

A personal architecture template for web services: an [Effect](https://effect.website/)
API and a [TanStack Start](https://tanstack.com/start) console sharing one HTTP
contract and one set of authorization predicates, in a Bun + Turborepo monorepo.

Not a product — a reference. The point of every choice here is to be worth
copying into the next service.

## Apps and packages

- `@repo/backend` — the API: Effect on Bun, Drizzle, Postgres
- `@repo/web` — the console: TanStack Start with Chakra UI
- `@repo/e2e` — [Playwright](https://playwright.dev) tests driving both against a real database
- `@repo/contracts` — the HTTP contract: the API implements it, the console derives its client from it
- `@repo/policies` — authorization predicates, evaluated by both sides
- `@repo/api-client` — typed client built from the contract
- `@repo/typescript-config` — shared `tsconfig.json` presets (`base`, `node`, `react-app`, `react-library`)

Each package's README explains its own decisions; this file is the map.

## Getting started

```bash
bun install
cd apps/backend && bun run db:reset   # create + migrate + seed the dev database
bun run dev                            # from the root: API on :3001, console on :3000
```

Postgres is expected on `localhost:5432`; override with `DATABASE_URL`.

## Toolbox

- [TypeScript 7](https://www.typescriptlang.org/) for static type checking
- [Oxlint](https://oxc.rs/docs/guide/usage/linter) for linting (`.oxlintrc.json`),
  [Oxfmt](https://oxc.rs/docs/guide/usage/formatter) for formatting
- [Vitest](https://vitest.dev) for unit and integration tests (`bun run test`),
  Playwright for end-to-end tests (`bun run test:e2e`)
- Dependency versions live in the workspace `catalog` in `package.json`; internal
  packages reference each other with `workspace:*`

```bash
bun run build          # turbo build across the workspace
bun run lint
bun run check-types
bun run test
bun run test:e2e
bun run format
```

One exception to the catalog: `apps/backend` pins `oxlint` and `typescript` to
the exact versions `@effect/tsgo` ships patched binaries for — see its README.
