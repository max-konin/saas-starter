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
- `@repo/observability` — one telemetry layer both services provide at startup
- `@repo/typescript-config` — shared `tsconfig.json` presets (`base`, `node`, `react-app`, `react-library`)

Each package's README explains its own decisions; this file is the map.

## Getting started

```bash
bun install
cd apps/backend && bun run db:reset   # create + migrate + seed the dev database
bun run dev                            # from the root: API on :3001, console on :3000
```

Postgres is expected on `localhost:5432`; override with `DATABASE_URL`.

## Background work

Long jobs — the CSV contact import is the worked example — go through a queue in
Postgres rather than a broker: the row and the job that processes it commit in
one transaction, and workers claim jobs with `FOR UPDATE SKIP LOCKED`. See
[`apps/backend/src/modules/jobs`](apps/backend/src/modules/jobs/README.md) for
why, and for what a crashed worker costs.

The runner shares the API's process by default, so the command above is all a
developer needs. To run it as its own deployable instead:

```bash
INLINE_WORKER=false bun run dev              # the API, serving only requests
cd apps/backend && bun run worker            # the jobs, beside it
```

Either way a job carries the `traceparent` of the request that queued it, so the
click and the work it caused appear on one trace.

## Toolbox

- [TypeScript 7](https://www.typescriptlang.org/) for static type checking
- [Oxlint](https://oxc.rs/docs/guide/usage/linter) for linting (`.oxlintrc.json`),
  [Oxfmt](https://oxc.rs/docs/guide/usage/formatter) for formatting
- [Vitest](https://vitest.dev) for unit and integration tests (`bun run test`),
  Playwright for end-to-end tests (`bun run test:e2e`)
- [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) for architecture
  rules (`.dependency-cruiser.cjs`, `bun run check:architecture`)
- `bun run verify` runs every check above except e2e — the one command to run
  before pushing. CI runs it, then the e2e suite
- Coverage, measured on every run and posted to pull requests, informational
  only: Vitest (istanbul — the tests run on Bun, which has no V8) for the backend
  and policies, and in e2e the console's client code as the browser ran it
  (`page.coverage` + monocart-reporter). Server code is measured by the backend's
  own tests, not by e2e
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

## Observability

A request is one trace, from the click to the SQL. The console's server
function opens the root span, the API client writes it into the outgoing
request as a `traceparent` header, and the API parents its own request span on
it — so the two services produce a single tree:

```
tenants.changeMemberRole            (web, server function)
  http.client PATCH                 (web → API)
    http.server PATCH               (API, user.id / tenant.id)
      db.query                      (the membership lookup in the middleware)
      tenants.changeMemberRole      (API, the use-case)
        db.transaction
          db.query  select … for update
          db.query  update memberships …
```

Nothing in the code names a vendor. Both services read the same three
variables, and with no endpoint set nothing is exported at all — telemetry is
off in development until you ask for it:

| Variable                      | Meaning                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | where traces, logs and metrics go. Unset = no exporter                               |
| `LOG_FORMAT`                  | `pretty` (default) for a terminal, `json` for a log pipeline                         |
| `LOG_LEVEL`                   | `Info` by default; `Debug` adds one line per SQL statement                           |
| `LOG_SQL_PARAMS`              | API only. Statement parameters carry row data — off unless you are debugging a query |

To see it locally, run a collector and point both apps at it:

```bash
docker compose up -d otel      # Grafana + Tempo + Loki + Prometheus, one container
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 bun run dev
```

Grafana is on <http://localhost:3333> — Explore → Tempo → Search shows the
traces, and a log line found in Loki links to the trace it was written under.

### Dashboards

Three arrive with the image (RED Metrics, classic and native histogram, plus a
JVM one that stays empty here). The fourth is ours and lives in the repository:

**SaaS Starter — Service Overview** (`docker/grafana/dashboards/`), provisioned
into the container on startup, service picked with a variable:

- rate, failure share and p95 across the service's requests
- throughput and p95 per operation
- **use-case outcomes** — one series per use-case and status, so a policy that
  starts refusing is visible before anyone reports it
- statements and transactions per second, and p95 transaction duration
- the slowest traces and the matching logs, side by side

It reads span metrics (`traces_spanmetrics_*`) that the collector derives from
the traces themselves — no metric instrumentation in the application code. Edit
a panel in the UI and export it back into `docker/grafana/dashboards/`; the
container is disposable, the JSON is not.

Logs are structured and carry the actor: the auth middleware annotates every
line a request produces with `userId` and `tenantId`, so a use-case only logs
what it decided (`member role changed`, `role change refused: tenant would lose
its last owner`). Ids only — names and email addresses do not belong in a log
pipeline.
