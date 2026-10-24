import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { ContactNotFound } from "../errors.ts";
import { listNotes } from "./list-notes.ts";

const { contacts, memberships } = fixtures;

useDatabase();

describe("list-notes use-case", () => {
  it.effect("any member may read a contact's notes", () =>
    Effect.gen(function* () {
      const notes = yield* Effect.provide(
        listNotes(contacts.ada.id),
        asMember(memberships.carolMemberAtAcme),
      );

      assert.lengthOf(notes, 2);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a contact of another tenant does not exist", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(listNotes(contacts.ada.id), asMember(memberships.eveOwnsGlobex)),
      );

      assert.instanceOf(error, ContactNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
