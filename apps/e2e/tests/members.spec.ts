import type { Page } from "@playwright/test";
import { expect, people, tenants, test, visit } from "./support/test.ts";

const acme = tenants.acme.path;

const rowFor = (page: Page, person: { email: string }) =>
  page.getByRole("row").filter({ hasText: person.email });

const roleSelectFor = (page: Page, person: { name: string }) =>
  page.getByLabel(`Role for ${person.name}`);

test.describe("member management", () => {
  test("an owner promotes a member, and the change is persisted", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await roleSelectFor(page, people.carol).selectOption("admin");

    // the select shows what was picked either way — reload to see what the API
    // actually stored
    await page.reload();

    await expect(roleSelectFor(page, people.carol)).toHaveValue("admin");
  });

  test("an admin removes a member", async ({ page, actAs }) => {
    await actAs("bob");
    await visit(page, acme);

    await rowFor(page, people.carol).getByRole("button", { name: "Remove" }).click();

    await expect(rowFor(page, people.carol)).toHaveCount(0);

    await page.reload();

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

  test("a member is offered nothing they would be refused", async ({ page, actAs }) => {
    await actAs("carol");
    await visit(page, acme);

    // changing roles is an owner's job
    await expect(roleSelectFor(page, people.alice)).toBeDisabled();
    // and so is removing somebody else
    await expect(rowFor(page, people.bob).getByRole("button")).toBeDisabled();
    // leaving is always allowed
    await expect(rowFor(page, people.carol).getByRole("button", { name: "Leave" })).toBeEnabled();

    await expect(page.getByRole("button", { name: "Add member" })).toBeDisabled();
    await expect(page.getByText("requires the admin role")).toBeVisible();
  });

  test("the last owner cannot leave the tenant", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await expect(rowFor(page, people.alice).getByRole("button", { name: "Leave" })).toBeDisabled();
  });

  test("switching persona changes what the console offers", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, acme);

    await expect(roleSelectFor(page, people.carol)).toBeEnabled();

    await page.getByLabel("Acting as").selectOption(String(people.carol.id));

    await expect(roleSelectFor(page, people.carol)).toBeDisabled();
  });
});
