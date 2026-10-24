import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { ContactNotFound } from "../errors.ts";
import { addNote } from "./add-note.ts";

const { contacts, memberships, users } = fixtures;

useDatabase();

describe("add-note use-case", () => {
  it.effect("any member may add a note, and becomes its author", () =>
    Effect.gen(function* () {
      const note = yield* Effect.provide(
        addNote(contacts.grace.id, "Call back on Friday."),
        asMember(memberships.carolMemberAtAcme),
      );

      assert.strictEqual(note.authorId, users.carol.id);
      assert.strictEqual(note.authorName, users.carol.name);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a contact of another tenant cannot be noted", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(addNote(contacts.ada.id, "x"), asMember(memberships.eveOwnsGlobex)),
      );

      assert.instanceOf(error, ContactNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
