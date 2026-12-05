# @repo/e2e

End-to-end tests. They drive the whole stack — the console, the API and
Postgres — which is why they are a package of their own rather than part of
either app.

## Commands

```bash
bun run test:e2e         # headless run
bun run test:e2e:ui      # Playwright's watch UI
bunx playwright test tests/members.spec.ts -g "an owner adds"   # one test
bunx playwright show-report                                     # last HTML report
```

The browser has to be there once per machine:

```bash
bunx playwright install chromium
```

## What a run does

Playwright starts both servers itself, on ports of their own and against a
database of its own, so a `bun run dev` on 3000/3001 is never disturbed:

|          | e2e                | dev                |
| -------- | ------------------ | ------------------ |
| console  | 3100               | 3000               |
| API      | 3101               | 3001               |
| database | `saas_starter_e2e` | `saas_starter_dev` |

`globalSetup` runs `db:reset` in apps/backend once — the database is created if
missing and its schema recreated from the drizzle models — and every test starts
with `db:seed`, so each one begins from the same fixtures. Both are the backend's
own scripts: the seed data has one definition, in `apps/backend/src/db`.

Override any of it with `E2E_WEB_PORT`, `E2E_API_PORT`, `E2E_DATABASE_URL`.

Because the database is shared and rewritten between tests, the suite runs with
a single worker.

## Coverage

Every run measures the console's client code — what the browser ran, mapped
back to `apps/web/src` through Vite's source maps. An automatic fixture in
`tests/support/test.ts` records it per test with Playwright's `page.coverage`
(Chromium only); monocart-reporter merges it into `coverage/` (`index.html`,
plus the Markdown summary CI posts to the pull request). Files no test loaded
count as uncovered; `*.server.ts`, stories and the generated route tree are left
out. Server code is not measured here — the backend's own tests do that.

## Writing a test

```ts
import { expect, people, tenants, test, visit } from "./support/test.ts";

test("an owner promotes a member", async ({ page, actAs }) => {
  await actAs("alice");
  await visit(page, tenants.acme.path);
  ...
});
```

- `people` and `tenants` name the fixtures (`people.carol.email`), so a test
  reads as a story rather than as a list of ids.
- `actAs` picks who the console is acting as — it writes the same cookie the
  persona switcher does. There is no login yet; see the console's README.
- `visit` navigates **and waits for hydration**. The pages are server-rendered,
  so their markup is on screen and clickable before React has attached a single
  handler; clicking earlier silently does nothing. The signal it waits for is
  `<body data-hydrated="true">`, set by `HydrationMarker` in the console.

Assert against what the API stored, not just against what the page shows: a
`selectOption` moves a native select whether or not the write succeeded, so the
mutation tests reload before asserting.
