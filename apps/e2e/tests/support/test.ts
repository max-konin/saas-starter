import { test as base, type Page } from "@playwright/test";
import { addCoverageReport } from "monocart-reporter";
import { seedDatabase } from "./database.ts";
import { webPort } from "./environment.ts";

/**
 * The seeded cast, as the tests refer to it. These are the fixtures the API
 * loads (`bun run db:seed` in apps/backend) — if they change there, they change
 * here, and the assertions that name them fail loudly.
 */
export const people = {
  alice: { id: 901, name: "Alice", email: "alice@test.dev" },
  bob: { id: 902, name: "Bob", email: "bob@test.dev" },
  carol: { id: 903, name: "Carol", email: "carol@test.dev" },
  dave: { id: 904, name: "Dave", email: "dave@test.dev" },
  eve: { id: 905, name: "Eve", email: "eve@test.dev" },
} as const;

export const tenants = {
  acme: { id: 901, name: "Acme Inc", path: "/tenants/901" },
  globex: { id: 902, name: "Globex", path: "/tenants/902" },
} as const;

type PersonName = keyof typeof people;

export const test = base.extend<{
  /** Acts as one of the seeded users, the way the persona switcher would. */
  actAs: (person: PersonName) => Promise<void>;
  /** Every test drives the real API, so every test starts from the fixtures. */
  seededDatabase: void;
  /** What the console's code ran in the browser, for the coverage report. */
  clientCoverage: void;
}>({
  actAs: async ({ context }, use) => {
    await use(async (person) => {
      await context.addCookies([
        {
          name: "demo_user_id",
          value: String(people[person].id),
          url: `http://localhost:${webPort}`,
        },
      ]);
    });
  },

  // An automatic fixture rather than `test.beforeEach` at module scope. A hook
  // declared here would attach to whichever spec file imported this module
  // first and to no other, because the import is cached for the rest of the
  // worker's life — every later file would then run against whatever the
  // previous one left behind. A fixture belongs to `test` itself, so it runs
  // for every test in every file that uses it.
  seededDatabase: [
    // Playwright reads the destructuring pattern to work out which fixtures
    // this one depends on, and rejects any other parameter form. It depends on
    // none, so the pattern is empty.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await seedDatabase();
      await use();
    },
    { auto: true },
  ],

  // Not reset on navigation, so a test that reloads keeps what ran before.
  clientCoverage: [
    async ({ page }, use, testInfo) => {
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use();
      await addCoverageReport(await page.coverage.stopJSCoverage(), testInfo);
    },
    { auto: true },
  ],
});

/**
 * Opens a page and waits until it is interactive.
 *
 * The console is server-rendered: its markup is on screen — and clickable —
 * before React has attached a single handler. Acting on it any earlier means
 * silently doing nothing, so every test navigates through here.
 */
export const visit = async (page: Page, path: string) => {
  await page.goto(path);
  await page.locator("body[data-hydrated='true']").waitFor();
};

/** Reloads and, like `visit`, waits for the page to become interactive again. */
export const reload = async (page: Page) => {
  await page.reload();
  await page.locator("body[data-hydrated='true']").waitFor();
};

/**
 * Waits for the next server-function round trip to complete. A native control
 * moves the moment it is clicked whether or not the write behind it succeeded,
 * so a mutation test must hold until the POST lands before it asserts or
 * reloads — reloading earlier can cancel the write mid-flight.
 */
export const nextWrite = (page: Page) =>
  page.waitForResponse((response) => response.request().method() === "POST");

export { expect } from "@playwright/test";
