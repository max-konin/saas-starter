import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { ContactEmailTaken } from "../errors.ts";
import { createContact } from "./create-contact.ts";

const { contacts, memberships } = fixtures;

useDatabase();

describe("create-contact use-case", () => {
  it.effect("any member may add a contact", () =>
    Effect.gen(function* () {
      const contact = yield* Effect.provide(
        createContact({ email: "new@contact.dev", firstName: "New", lastName: "Contact" }),
        asMember(memberships.carolMemberAtAcme),
      );

      assert.strictEqual(contact.email, "new@contact.dev");
      assert.isNull(contact.company);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an address the tenant already has is a conflict, not a database failure", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          createContact({ email: contacts.ada.email, firstName: "Ada", lastName: "Again" }),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, ContactEmailTaken);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("the same address is free in another tenant", () =>
    Effect.gen(function* () {
      const contact = yield* Effect.provide(
        createContact({ email: contacts.grace.email, firstName: "Grace", lastName: "Hopper" }),
        asMember(memberships.eveOwnsGlobex),
      );

      assert.strictEqual(contact.email, contacts.grace.email);
    }).pipe(Effect.provide(DbLive)),
  );
});
