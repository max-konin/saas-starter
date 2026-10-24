import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { insertContact } from "./mutations.ts";
import { findContact, findNote, listContactNotes, listContactsPage } from "./queries.ts";

const { contactNotes, contacts, tenants, users } = fixtures;

useDatabase();

describe("contact queries", () => {
  it.effect("listContactsPage returns only the tenant's own contacts", () =>
    Effect.gen(function* () {
      const acme = yield* listContactsPage(tenants.acme.id, 1, 25);
      const globex = yield* listContactsPage(tenants.globex.id, 1, 25);

      assert.strictEqual(acme.total, 3);
      assert.sameMembers(
        acme.items.map((contact) => contact.email),
        [contacts.ada.email, contacts.grace.email, contacts.alan.email],
      );

      // the same address exists in both tenants, and each sees only its own row
      assert.strictEqual(globex.total, 1);
      assert.strictEqual(globex.items[0]?.id, contacts.adaAtGlobex.id);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listContactsPage reports the total independently of the page", () =>
    Effect.gen(function* () {
      const first = yield* listContactsPage(tenants.acme.id, 1, 2);
      const second = yield* listContactsPage(tenants.acme.id, 2, 2);
      const beyond = yield* listContactsPage(tenants.acme.id, 3, 2);

      assert.lengthOf(first.items, 2);
      assert.lengthOf(second.items, 1);
      assert.lengthOf(beyond.items, 0);

      for (const page of [first, second, beyond]) {
        assert.strictEqual(page.total, 3);
      }
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listContactsPage pages a stable order without repeating a row", () =>
    Effect.gen(function* () {
      const first = yield* listContactsPage(tenants.acme.id, 1, 2);
      const second = yield* listContactsPage(tenants.acme.id, 2, 2);

      const seen = [...first.items, ...second.items].map((contact) => contact.id);

      assert.sameMembers(seen, [contacts.ada.id, contacts.grace.id, contacts.alan.id]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listContactsPage returns an empty page past the end", () =>
    Effect.gen(function* () {
      const page = yield* listContactsPage(tenants.globex.id, 2, 25);

      assert.lengthOf(page.items, 0);
      assert.strictEqual(page.total, 1);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("findContact is scoped to the tenant", () =>
    Effect.gen(function* () {
      const own = yield* findContact(tenants.acme.id, contacts.ada.id);
      const foreign = yield* findContact(tenants.globex.id, contacts.ada.id);

      assert.isTrue(Option.isSome(own));
      assert.isTrue(Option.isNone(foreign));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a newly inserted contact is listed exactly once", () =>
    Effect.gen(function* () {
      const created = yield* insertContact({
        tenantId: tenants.acme.id,
        email: "new@contact.dev",
        firstName: "New",
        lastName: "Contact",
        company: null,
      });

      const first = yield* listContactsPage(tenants.acme.id, 1, 3);
      const second = yield* listContactsPage(tenants.acme.id, 2, 3);

      const found = [...first.items, ...second.items].filter(
        (contact) => contact.id === created.id,
      );

      assert.strictEqual(first.total, 4);
      assert.lengthOf(found, 1);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listContactNotes returns the contact's notes oldest first, with author names", () =>
    Effect.gen(function* () {
      const notes = yield* listContactNotes(tenants.acme.id, contacts.ada.id);

      assert.deepStrictEqual(
        notes.map((note) => [note.id, note.authorName]),
        [
          [contactNotes.carolOnAda.id, users.carol.name],
          [contactNotes.bobOnAda.id, users.bob.name],
        ],
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listContactNotes sees nothing through another tenant", () =>
    Effect.gen(function* () {
      const notes = yield* listContactNotes(tenants.globex.id, contacts.ada.id);

      assert.lengthOf(notes, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("findNote finds a note only under its own contact and tenant", () =>
    Effect.gen(function* () {
      const found = yield* findNote(tenants.acme.id, contacts.ada.id, contactNotes.carolOnAda.id);
      const otherContact = yield* findNote(
        tenants.acme.id,
        contacts.grace.id,
        contactNotes.carolOnAda.id,
      );
      const otherTenant = yield* findNote(
        tenants.globex.id,
        contacts.ada.id,
        contactNotes.carolOnAda.id,
      );

      assert.strictEqual(Option.getOrThrow(found).authorId, users.carol.id);
      assert.isTrue(Option.isNone(otherContact));
      assert.isTrue(Option.isNone(otherTenant));
    }).pipe(Effect.provide(DbLive)),
  );
});
