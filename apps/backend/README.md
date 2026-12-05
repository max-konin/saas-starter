# @repo/backend

Effect HTTP API implementing `@repo/contracts`.

```bash
bun run dev          # :3001, or PORT=… for another
bun run test
bun run db:seed      # replace the database contents with the fixtures
bun run db:reset     # create the database if missing, recreate the schema, seed
bun run db:push
bun run check-types
bun run lint
```

## Modules

Each bounded context lives in `src/modules/<name>`. Another module may import
only what its `index.ts` exports; the rest is private and may change freely.
`src/shared` is infrastructure and knows no module. The files that do know every
module — `app.ts`, `job-handlers.ts`, and `src/db` (all schemas, the fixtures) —
sit at the top level. `bun run check:architecture` enforces all of this.

## Fixtures

`src/db/fixtures.ts` is one dataset used everywhere: the test harness
reloads it before every test, the e2e run reloads it between tests, and
`bun run db:seed` writes it into the development database. What you click
through locally is what the tests assert against.

| user  | id  | membership                                              |
| ----- | --- | ------------------------------------------------------- |
| Alice | 901 | owner of acme (901)                                     |
| Bob   | 902 | admin at acme                                           |
| Carol | 903 | member at acme                                          |
| Eve   | 905 | owner of globex (902)                                   |
| Dave  | 904 | none — the one to add when trying out member management |

`db:seed` truncates the three tables before inserting and restarts the identity
sequences, so it refuses to run with `NODE_ENV=production`. `db:reset` goes
further — it drops and recreates the whole schema — and carries the same guard.

## Logging and tracing

`telemetryLayer` from `@repo/observability` is provided once, in `index.ts`;
everything below it logs and traces without asking for a service. The root
README documents the environment variables and how to run a collector locally.

What this app adds on top:

- **A span per use-case.** `Effect.fn("tenants.changeMemberRole")` names it, and
  the use-case annotates it with the ids it acted on. A use-case also logs the
  decision it made — including refusals, which are the interesting half.
- **A span per statement.** `Db.use` runs each call as `db.query` with the SQL
  as an attribute, and `withTransaction` wraps its statements in
  `db.transaction`. A slow endpoint says which statement was slow.
- **Actor annotations.** The auth middleware annotates the request span and
  every log line under it with `userId`/`tenantId`, so nothing downstream has
  to repeat itself.

`src/shared/db/query-log.ts` is where drizzle's synchronous logger is bridged
into Effect. Drizzle reports a statement from outside any fiber, so the
statement is parked in an `AsyncLocalStorage` slot and re-emitted inside the
fiber, where the log line inherits its span — read the comment there before
changing it, the `await` placement is load-bearing.

## Pinned tool versions

`oxlint` and `typescript` are pinned to exact versions here instead of using the
workspace catalog: `@effect/tsgo` ships patched binaries for specific versions
(see its `artifacts/` directory), and the `prepare` script swaps them in. Bump
these two only together with `@effect/tsgo`.

## Authentication

Not implemented. `src/shared/auth/auth-middleware.ts` is a stub that reads
`x-user-id` and `x-tenant-id` and looks the membership up. The contract does not
name those headers — it only declares that an endpoint is authenticated and may
answer 401 or 403 — so replacing this with real sessions touches the middleware
and the console's client layer, and no endpoint.
