import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { insertContact } from "./mutations.ts";
import { findContact, listContactsPage } from "./queries.ts";

const { contacts, tenants } = fixtures;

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
});
