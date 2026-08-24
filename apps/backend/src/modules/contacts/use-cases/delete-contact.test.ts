import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { ContactNotFound } from "../errors.ts";
import { findContact } from "../models/queries.ts";
import { deleteContact } from "./delete-contact.ts";

const { contacts, memberships } = fixtures;

useDatabase();

describe("delete-contact use-case", () => {
  it.effect("an admin may delete a contact", () =>
    Effect.gen(function* () {
      yield* Effect.provide(deleteContact(contacts.ada.id), asMember(memberships.bobAdminAtAcme));

      const remaining = yield* findContact(fixtures.tenants.acme.id, contacts.ada.id);

      assert.isTrue(Option.isNone(remaining));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a member may not", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(deleteContact(contacts.ada.id), asMember(memberships.carolMemberAtAcme)),
      );

      assert.instanceOf(error, NotPermitted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a contact of another tenant does not exist", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(deleteContact(contacts.ada.id), asMember(memberships.eveOwnsGlobex)),
      );

      assert.instanceOf(error, ContactNotFound);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleting the same contact twice is a not-found", () =>
    Effect.gen(function* () {
      const context = asMember(memberships.aliceOwnsAcme);

      yield* Effect.provide(deleteContact(contacts.ada.id), context);

      const error = yield* Effect.flip(Effect.provide(deleteContact(contacts.ada.id), context));

      assert.instanceOf(error, ContactNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
