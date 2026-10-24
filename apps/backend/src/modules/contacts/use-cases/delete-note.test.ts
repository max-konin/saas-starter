import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { NoteNotFound } from "../errors.ts";
import { findNote } from "../models/queries.ts";
import { deleteNote } from "./delete-note.ts";

const { contactNotes, contacts, memberships, tenants } = fixtures;

useDatabase();

describe("delete-note use-case", () => {
  it.effect("the author may delete their own note", () =>
    Effect.gen(function* () {
      yield* Effect.provide(
        deleteNote(contacts.ada.id, contactNotes.carolOnAda.id),
        asMember(memberships.carolMemberAtAcme),
      );

      const gone = yield* findNote(tenants.acme.id, contacts.ada.id, contactNotes.carolOnAda.id);

      assert.isTrue(Option.isNone(gone));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a member may not delete a colleague's note", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          deleteNote(contacts.ada.id, contactNotes.bobOnAda.id),
          asMember(memberships.carolMemberAtAcme),
        ),
      );

      assert.instanceOf(error, NotPermitted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an admin may delete a member's note", () =>
    Effect.gen(function* () {
      yield* Effect.provide(
        deleteNote(contacts.ada.id, contactNotes.carolOnAda.id),
        asMember(memberships.bobAdminAtAcme),
      );

      const gone = yield* findNote(tenants.acme.id, contacts.ada.id, contactNotes.carolOnAda.id);

      assert.isTrue(Option.isNone(gone));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleting the same note twice is a not-found", () =>
    Effect.gen(function* () {
      const context = asMember(memberships.aliceOwnsAcme);

      yield* Effect.provide(deleteNote(contacts.ada.id, contactNotes.carolOnAda.id), context);

      const error = yield* Effect.flip(
        Effect.provide(deleteNote(contacts.ada.id, contactNotes.carolOnAda.id), context),
      );

      assert.instanceOf(error, NoteNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
