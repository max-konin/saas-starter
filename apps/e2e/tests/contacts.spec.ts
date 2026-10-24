import type { Page } from "@playwright/test";
import { expect, nextWrite, reload, tenants, test, visit } from "./support/test.ts";

const contactsPath = `${tenants.acme.path}/contacts`;

// The contact fixtures the API seeds, as the tests name them.
const seededContacts = {
  ada: "ada@lovelace.dev",
  grace: "grace@hopper.dev",
  alan: "alan@turing.dev",
} as const;

const rowFor = (page: Page, email: string) => page.getByRole("row").filter({ hasText: email });

const deleteAda = (page: Page) =>
  rowFor(page, seededContacts.ada).getByRole("button", { name: "Delete Ada Lovelace" });

const openAdaNotes = async (page: Page) => {
  await rowFor(page, seededContacts.ada)
    .getByRole("button", { name: "Notes on Ada Lovelace" })
    .click();

  return page.getByRole("dialog");
};

test.describe("contacts", () => {
  test("lists the tenant's contacts, reached from the members page", async ({ page, actAs }) => {
    await actAs("alice");
    await visit(page, tenants.acme.path);
    await page.getByRole("link", { name: "Contacts" }).click();

    await expect(page).toHaveURL(new RegExp(`${contactsPath}$`));
    await expect(page.getByRole("heading", { name: "Contacts" })).toBeVisible();

    for (const email of Object.values(seededContacts)) {
      await expect(rowFor(page, email)).toBeVisible();
    }
  });

  test("another tenant's contacts are not listed", async ({ page, actAs }) => {
    // globex has its own Ada, at the same address as acme's
    await actAs("eve");
    await visit(page, `${tenants.globex.path}/contacts`);

    await expect(rowFor(page, seededContacts.ada)).toBeVisible();
    await expect(rowFor(page, seededContacts.grace)).toHaveCount(0);
  });

  test("a non-member is refused", async ({ page, actAs }) => {
    await actAs("dave");
    await visit(page, contactsPath);

    await expect(page.getByText("You do not have access to this.")).toBeVisible();
  });

  test("adds a contact, and it survives a reload", async ({ page, actAs }) => {
    await actAs("carol");
    await visit(page, contactsPath);

    await page.getByLabel("First name").fill("Barbara");
    await page.getByLabel("Last name").fill("Liskov");
    await page.getByLabel("Email").fill("barbara@liskov.dev");
    await page.getByLabel("Company").fill("Substitution Inc");

    const written = nextWrite(page);
    await page.getByRole("button", { name: "Add contact" }).click();
    await written;

    await reload(page);

    const row = rowFor(page, "barbara@liskov.dev");

    await expect(row).toBeVisible();
    await expect(row).toContainText("Substitution Inc");
  });

  test("an address the tenant already has is refused", async ({ page, actAs }) => {
    await actAs("carol");
    await visit(page, contactsPath);

    await page.getByLabel("First name").fill("Ada");
    await page.getByLabel("Last name").fill("Twice");
    await page.getByLabel("Email").fill(seededContacts.ada);

    const written = nextWrite(page);
    await page.getByRole("button", { name: "Add contact" }).click();
    await written;

    await expect(page.getByText("The change was not saved")).toBeVisible();
  });

  test("imports a CSV in the background and reports what it did", async ({ page, actAs }) => {
    await actAs("bob");
    await visit(page, contactsPath);

    // one good row, one address the tenant already has, and one that is not an
    // address at all — the three outcomes the import reports
    const csv = [
      "email,firstName,lastName,company",
      "barbara@liskov.dev,Barbara,Liskov,MIT",
      `${seededContacts.ada},Ada,Again,`,
      "not-an-address,Alan,Kay,",
    ].join("\n");

    await page.getByLabel("CSV file").setInputFiles({
      name: "contacts.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });

    await page.getByRole("button", { name: "Import contacts" }).click();

    // the worker runs in the background: the console polls until it settles
    await expect(page.getByText("completed")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("3 of 3 rows — 1 imported, 2 skipped")).toBeVisible();

    const skipped = page.getByRole("table", { name: "Skipped rows" });

    await expect(skipped.getByRole("row").filter({ hasText: seededContacts.ada })).toContainText(
      "already in this tenant's contacts",
    );
    await expect(skipped.getByRole("row").filter({ hasText: "not-an-address" })).toContainText(
      "not a valid email address",
    );

    // the imported contact reached the list the page is sitting on
    await expect(rowFor(page, "barbara@liskov.dev")).toBeVisible();

    await reload(page);

    await expect(rowFor(page, "barbara@liskov.dev")).toContainText("MIT");
  });

  test("a member is not offered the import", async ({ page, actAs }) => {
    await actAs("carol");
    await visit(page, contactsPath);

    await expect(page.getByLabel("CSV file")).toHaveCount(0);
    await expect(page.getByText(/requires the.*admin.*role/)).toBeVisible();
  });

  test("an admin deletes a contact, a member is not offered the choice", async ({
    page,
    actAs,
  }) => {
    await actAs("carol");
    await visit(page, contactsPath);

    // the API refuses a member's delete, so the console does not offer it
    await expect(deleteAda(page)).toBeDisabled();

    await actAs("bob");
    await reload(page);

    const written = nextWrite(page);
    await deleteAda(page).click();
    await written;

    await reload(page);

    await expect(rowFor(page, seededContacts.ada)).toHaveCount(0);
    await expect(rowFor(page, seededContacts.grace)).toBeVisible();
  });

  test("a note can be changed by its author or an admin, not by another member", async ({
    page,
    actAs,
  }) => {
    // the seeded notes on Ada: one by Carol (a member), one by Bob (an admin)
    await actAs("carol");
    await visit(page, contactsPath);

    let drawer = await openAdaNotes(page);
    const carolsNote = drawer.getByRole("article", { name: "Note by Carol" });
    const bobsNote = drawer.getByRole("article", { name: "Note by Bob" });

    // decided per note: the same viewer, two different answers
    await expect(bobsNote.getByRole("button", { name: "Edit" })).toBeDisabled();
    await expect(bobsNote.getByRole("button", { name: "Delete" })).toBeDisabled();

    await carolsNote.getByRole("button", { name: "Edit" }).click();
    await drawer.getByLabel("Edit note by Carol").fill("Prefers calls now.");

    const edited = nextWrite(page);
    await drawer.getByRole("button", { name: "Save" }).click();
    await edited;

    await expect(carolsNote).toContainText("Prefers calls now.");

    await actAs("bob");
    await reload(page);

    drawer = await openAdaNotes(page);

    const deleted = nextWrite(page);
    await drawer
      .getByRole("article", { name: "Note by Carol" })
      .getByRole("button", { name: "Delete" })
      .click();
    await deleted;

    await expect(drawer.getByRole("article", { name: "Note by Carol" })).toHaveCount(0);
    await expect(drawer.getByRole("article", { name: "Note by Bob" })).toBeVisible();
  });
});
