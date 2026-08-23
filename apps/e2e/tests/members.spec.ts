import type { Page } from "@playwright/test";
import { expect, nextWrite, people, reload, tenants, test, visit } from "./support/test.ts";

const acme = tenants.acme.path;

const rowFor = (page: Page, person: { email: string }) =>
  page.getByRole("row").filter({ hasText: person.email });

const roleSelectFor = (page: Page, person: { name: string }) =>
  page.getByLabel(`Role for ${person.name}`);

test.describe("member management", () => {
  test("an owner promotes a member, and the change is persisted", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    const written = nextWrite(page);

    await roleSelectFor(page, people.carol).selectOption("admin");
    await written;

    // a native select shows what was picked whether or not the write landed —
    // reload to see what the API actually stored
    await reload(page);

    await expect(roleSelectFor(page, people.carol)).toHaveValue("admin");
  });

  test("a role change shows immediately, before the request lands", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    // hold the write open: the optimistic value must be on screen while the
    // request is still in flight, not only after it answers
    await page.route("**/_serverFn/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });

    await roleSelectFor(page, people.carol).selectOption("admin");

    await expect(roleSelectFor(page, people.carol)).toHaveValue("admin");
    // and the table is not replaced by a spinner while it happens
    await expect(rowFor(page, people.carol)).toBeVisible();
  });

  test("an admin removes a member", async ({ page, actAs }) => {
    await actAs("bob");
    await visit(page, acme);

    const written = nextWrite(page);

    await rowFor(page, people.carol).getByRole("button", { name: "Remove" }).click();
    await written;
    await reload(page);

    // the others anchor the assertion: an error page would also have no rows
    await expect(rowFor(page, people.alice)).toBeVisible();
    await expect(rowFor(page, people.bob)).toBeVisible();
    await expect(rowFor(page, people.carol)).toHaveCount(0);
  });

  test("an owner adds a member by id", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await page.getByLabel("User id").fill(String(people.dave.id));
    await page.getByRole("button", { name: "Add member" }).click();

    await expect(rowFor(page, people.dave)).toBeVisible();
    await expect(roleSelectFor(page, people.dave)).toHaveValue("member");
  });

  test("adding the same member twice reports the conflict", async ({ page, actAs }) => {
    await actAs("bob");
    await visit(page, acme);

    // carol is already a member
    await page.getByLabel("User id").fill(String(people.carol.id));
    await page.getByRole("button", { name: "Add member" }).click();

    await expect(page.getByText("The change was not saved")).toBeVisible();
    await expect(page.getByText(/conflicts with the current state/)).toBeVisible();
  });

  test("a member is offered nothing they would be refused", async ({ page, actAs }) => {
    await actAs("carol");
    await visit(page, acme);

    // changing roles is an owner's job
    await expect(roleSelectFor(page, people.alice)).toBeDisabled();
    // and so is removing somebody else
    await expect(rowFor(page, people.bob).getByRole("button", { name: "Remove" })).toBeDisabled();
    // leaving is always allowed
    await expect(rowFor(page, people.carol).getByRole("button", { name: "Leave" })).toBeEnabled();

    await expect(page.getByRole("button", { name: "Add member" })).toBeDisabled();
    await expect(page.getByText("requires the admin role")).toBeVisible();
  });

  test("the last owner cannot leave, and cannot demote themselves", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await expect(rowFor(page, people.alice).getByRole("button", { name: "Leave" })).toBeDisabled();

    // the owner option is the only one open in alice's own role select
    const aliceRoleOptions = roleSelectFor(page, people.alice).locator("option:not([disabled])");

    await expect(aliceRoleOptions).toHaveCount(1);
  });

  test("switching persona changes what the console offers", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await expect(roleSelectFor(page, people.carol)).toBeEnabled();

    await page.getByLabel("Acting as").selectOption(String(people.carol.id));

    await expect(roleSelectFor(page, people.carol)).toBeDisabled();
  });
});
