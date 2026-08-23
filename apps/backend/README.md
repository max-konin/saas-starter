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

## Fixtures

`src/shared/db/fixtures.ts` is one dataset used everywhere: the test harness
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
sequences, so it refuses to run with `NODE_ENV=production`.

## Authentication

Not implemented. `src/shared/auth/auth-middleware.ts` is a stub that reads
`x-user-id` and `x-tenant-id` and looks the membership up. The contract does not
name those headers — it only declares that an endpoint is authenticated and may
answer 401 or 403 — so replacing this with real sessions touches the middleware
and the console's client layer, and no endpoint.
