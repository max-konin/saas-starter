import { expect, people, tenants, test, visit } from "./support/test.ts";

test.describe("tenants", () => {
  test("lists the seeded tenants", async ({ page }) => {
    await visit(page, "/");

    await expect(page.getByRole("heading", { name: "Tenants" })).toBeVisible();
    await expect(page.getByRole("link", { name: tenants.acme.name })).toBeVisible();
    await expect(page.getByRole("link", { name: tenants.globex.name })).toBeVisible();
  });

  test("opens a tenant and shows its members", async ({ page }) => {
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
});
