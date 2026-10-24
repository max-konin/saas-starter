import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbLive, isUniqueViolation, type DbError } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import {
  deleteContact,
  deleteNote,
  insertContact,
  insertContactsSkippingDuplicates,
  insertNote,
  updateNoteBody,
} from "./mutations.ts";
import { listContactsPage } from "./queries.ts";

const { contactNotes, contacts, tenants, users } = fixtures;

useDatabase();

describe("contact mutations", () => {
  it.effect("insertContact stores the contact and returns the wire model", () =>
    Effect.gen(function* () {
      const contact = yield* insertContact({
        tenantId: tenants.acme.id,
        email: "new@contact.dev",
        firstName: "New",
        lastName: "Contact",
        company: "Contoso",
      });

      assert.strictEqual(contact.email, "new@contact.dev");
      assert.strictEqual(contact.company, "Contoso");
      assert.isAbove(contact.id, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertContact rejects an address the tenant already has", () =>
    Effect.gen(function* () {
      const error: DbError = yield* Effect.flip(
        insertContact({
          tenantId: tenants.acme.id,
          email: contacts.ada.email,
          firstName: "Ada",
          lastName: "Again",
          company: null,
        }),
      );

      assert.isTrue(isUniqueViolation(error));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertContact accepts an address another tenant already has", () =>
    Effect.gen(function* () {
      const contact = yield* insertContact({
        tenantId: tenants.globex.id,
        email: contacts.grace.email,
        firstName: "Grace",
        lastName: "Hopper",
        company: null,
      });

      assert.strictEqual(contact.email, contacts.grace.email);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertContactsSkippingDuplicates returns only the rows it created", () =>
    Effect.gen(function* () {
      const inserted = yield* insertContactsSkippingDuplicates([
        {
          tenantId: tenants.acme.id,
          email: "fresh@contact.dev",
          firstName: "Fresh",
          lastName: "Contact",
          company: null,
        },
        {
          tenantId: tenants.acme.id,
          email: contacts.ada.email,
          firstName: "Ada",
          lastName: "Duplicate",
          company: null,
        },
      ]);

      assert.lengthOf(inserted, 1);
      assert.strictEqual(inserted[0]?.email, "fresh@contact.dev");

      // the existing row is left as it was, not overwritten by the skipped one
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);
      const ada = page.items.find((contact) => contact.email === contacts.ada.email);

      assert.strictEqual(ada?.lastName, contacts.ada.lastName);
      assert.strictEqual(page.total, 4);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertContactsSkippingDuplicates accepts an empty batch", () =>
    Effect.gen(function* () {
      const inserted = yield* insertContactsSkippingDuplicates([]);

      assert.lengthOf(inserted, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleteContact reports whether a row was removed", () =>
    Effect.gen(function* () {
      const removed = yield* deleteContact(tenants.acme.id, contacts.ada.id);
      const again = yield* deleteContact(tenants.acme.id, contacts.ada.id);

      assert.isTrue(removed);
      assert.isFalse(again);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleteContact refuses a contact of another tenant", () =>
    Effect.gen(function* () {
      const removed = yield* deleteContact(tenants.globex.id, contacts.ada.id);

      assert.isFalse(removed);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertNote stores the note under its author", () =>
    Effect.gen(function* () {
      const note = yield* insertNote({
        tenantId: tenants.acme.id,
        contactId: contacts.grace.id,
        authorId: users.carol.id,
        body: "Met at the conference.",
      });

      assert.strictEqual(note.authorId, users.carol.id);
      assert.strictEqual(note.authorName, users.carol.name);
      assert.strictEqual(note.body, "Met at the conference.");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("updateNoteBody rewrites the body and moves updatedAt", () =>
    Effect.gen(function* () {
      const updated = yield* updateNoteBody(tenants.acme.id, contactNotes.carolOnAda.id, "Edited.");
      const note = Option.getOrThrow(updated);

      assert.strictEqual(note.body, "Edited.");
      assert.strictEqual(note.authorName, users.carol.name);
      assert.isAbove(note.updatedAt.getTime(), note.createdAt.getTime());
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("updateNoteBody and deleteNote refuse a note of another tenant", () =>
    Effect.gen(function* () {
      const updated = yield* updateNoteBody(tenants.globex.id, contactNotes.carolOnAda.id, "x");
      const deleted = yield* deleteNote(tenants.globex.id, contactNotes.carolOnAda.id);

      assert.isTrue(Option.isNone(updated));
      assert.isFalse(deleted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleteNote reports whether a row was removed", () =>
    Effect.gen(function* () {
      const removed = yield* deleteNote(tenants.acme.id, contactNotes.carolOnAda.id);
      const again = yield* deleteNote(tenants.acme.id, contactNotes.carolOnAda.id);

      assert.isTrue(removed);
      assert.isFalse(again);
    }).pipe(Effect.provide(DbLive)),
  );
});
