import { expect, people, tenants, test, visit } from "./support/test.ts";

test.describe("tenants", () => {
  test("lists only the tenants the persona belongs to", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, "/");

    await expect(page.getByRole("heading", { name: "Tenants" })).toBeVisible();
    await expect(page.getByRole("link", { name: tenants.acme.name })).toBeVisible();
    // Eve's tenant is not Alice's business
    await expect(page.getByRole("link", { name: tenants.globex.name })).toHaveCount(0);
  });

  test("a persona with no tenants sees the empty state", async ({ page, actAs }) => {
    await actAs("dave");
    await visit(page, "/");

    await expect(page.getByText("No tenants yet")).toBeVisible();
  });

  test("opens a tenant and shows its members", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, "/");
    await page.getByRole("link", { name: tenants.acme.name }).click();

    await expect(page).toHaveURL(new RegExp(`${tenants.acme.path}$`));
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();

    for (const person of [people.alice, people.bob, people.carol]) {
      await expect(page.getByRole("row").filter({ hasText: person.email })).toBeVisible();
    }
  });

  test("tells a non-member they have no access", async ({ page, actAs }) => {
    await actAs("dave");
    await visit(page, tenants.acme.path);

    await expect(page.getByText("You do not have access to this.")).toBeVisible();
  });

  test("a member of another tenant is refused the same way", async ({ page, actAs }) => {
    // Eve owns globex; naming acme in the URL must not open it
    await actAs("eve");
    await visit(page, tenants.acme.path);

    await expect(page.getByText("You do not have access to this.")).toBeVisible();
    await expect(page.getByText(people.carol.email)).toHaveCount(0);
  });

  test("a malformed tenant id is a not-found page, not an error", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, "/tenants/not-a-number");

    await expect(page.getByText(/not found/i)).toBeVisible();
  });
});
