import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { NoteNotFound } from "../errors.ts";
import { findNote } from "../models/queries.ts";
import { editNote } from "./edit-note.ts";

const { contactNotes, contacts, memberships, tenants, users } = fixtures;

useDatabase();

describe("edit-note use-case", () => {
  it.effect("the author may edit their own note", () =>
    Effect.gen(function* () {
      const note = yield* Effect.provide(
        editNote(contacts.ada.id, contactNotes.carolOnAda.id, "Prefers calls now."),
        asMember(memberships.carolMemberAtAcme),
      );

      assert.strictEqual(note.body, "Prefers calls now.");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a member may not edit a colleague's note", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          editNote(contacts.ada.id, contactNotes.bobOnAda.id, "x"),
          asMember(memberships.carolMemberAtAcme),
        ),
      );
      const kept = yield* findNote(tenants.acme.id, contacts.ada.id, contactNotes.bobOnAda.id);

      assert.instanceOf(error, NotPermitted);
      assert.strictEqual(Option.getOrThrow(kept).body, contactNotes.bobOnAda.body);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an admin may edit a member's note, which stays the member's", () =>
    Effect.gen(function* () {
      const note = yield* Effect.provide(
        editNote(contacts.ada.id, contactNotes.carolOnAda.id, "Moderated."),
        asMember(memberships.bobAdminAtAcme),
      );

      assert.strictEqual(note.body, "Moderated.");
      assert.strictEqual(note.authorId, users.carol.id);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a note addressed through the wrong contact does not exist", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          editNote(contacts.grace.id, contactNotes.carolOnAda.id, "x"),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, NoteNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
