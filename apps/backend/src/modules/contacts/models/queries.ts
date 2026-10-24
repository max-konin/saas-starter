import { and, asc, count, desc, eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { users } from "../../users/models/schema.ts";
import { toContact } from "./Contact.ts";
import { toContactImport } from "./ContactImport.ts";
import { toContactNote } from "./ContactNote.ts";
import { contactImports, contactNotes, contacts } from "./schema.ts";

/**
 * One page of the tenant's contacts, plus how many there are in total — the
 * console cannot derive the second from the first, because a full page says
 * nothing about whether another one follows.
 *
 * Ordered by id: contacts are inserted, never reordered, so this is a stable
 * order that the index on (tenant_id, id) already serves.
 */
export const listContactsPage = (tenantId: number, page: number, pageSize: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select()
        .from(contacts)
        .where(eq(contacts.tenantId, tenantId))
        .orderBy(asc(contacts.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
    );

    const totals = yield* db.use((client) =>
      client.select({ total: count() }).from(contacts).where(eq(contacts.tenantId, tenantId)),
    );

    return { items: rows.map(toContact), total: totals[0]?.total ?? 0 };
  });

/** The tenant's recent imports, newest first. */
export const listImports = (tenantId: number, limit: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select()
        .from(contactImports)
        .where(eq(contactImports.tenantId, tenantId))
        .orderBy(desc(contactImports.id))
        .limit(limit),
    );

    return rows.map(toContactImport);
  });

export const findImport = (tenantId: number, importId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select()
        .from(contactImports)
        .where(and(eq(contactImports.tenantId, tenantId), eq(contactImports.id, importId)))
        .limit(1),
    );

    return Option.fromNullishOr(rows[0]).pipe(Option.map(toContactImport));
  });

/**
 * The import as the worker needs it: by id alone, because a job carries no
 * tenant, and with the uploaded file, which is the work itself.
 */
export const findImportForProcessing = (importId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client.select().from(contactImports).where(eq(contactImports.id, importId)).limit(1),
    );

    return Option.fromNullishOr(rows[0]);
  });

/** Scoped by tenant, so a contact id from another tenant simply does not exist. */
export const findContact = (tenantId: number, contactId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select()
        .from(contacts)
        .where(and(eq(contacts.tenantId, tenantId), eq(contacts.id, contactId)))
        .limit(1),
    );

    return Option.fromNullishOr(rows[0]);
  });

/** A contact's notes, oldest first, each with its author's name. */
export const listContactNotes = (tenantId: number, contactId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select({ note: contactNotes, authorName: users.name })
        .from(contactNotes)
        .innerJoin(users, eq(users.id, contactNotes.authorId))
        .where(and(eq(contactNotes.tenantId, tenantId), eq(contactNotes.contactId, contactId)))
        .orderBy(asc(contactNotes.id)),
    );

    return rows.map((row) => toContactNote(row.note, row.authorName));
  });

/**
 * Scoped by tenant and by contact: a note id is only found under the contact it
 * was written on, so a mismatched path is a 404 rather than a quiet success.
 */
export const findNote = (tenantId: number, contactId: number, noteId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select({ note: contactNotes, authorName: users.name })
        .from(contactNotes)
        .innerJoin(users, eq(users.id, contactNotes.authorId))
        .where(
          and(
            eq(contactNotes.tenantId, tenantId),
            eq(contactNotes.contactId, contactId),
            eq(contactNotes.id, noteId),
          ),
        )
        .limit(1),
    );

    return Option.fromNullishOr(rows[0]).pipe(
      Option.map((row) => toContactNote(row.note, row.authorName)),
    );
  });
