import type { ImportRowError } from "@repo/contracts/contacts/models";
import { and, eq, getTableColumns, sql } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { users } from "../../users/models/schema.ts";
import { toContact, type ContactRow, type NewContact } from "./Contact.ts";
import { toContactNote, type NewContactNote } from "./ContactNote.ts";
import {
  storedErrorLimit,
  toContactImport,
  type ContactImportRow,
  type NewContactImport,
} from "./ContactImport.ts";
import { contactImports, contactNotes, contacts } from "./schema.ts";

export const insertContact = (input: NewContact) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(contacts).values(input).returning());

    const row: ContactRow | undefined = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return toContact(row);
  });

/**
 * Inserts what it can and returns only the rows that were actually created:
 * whatever collides with an existing (tenant, email) is skipped rather than
 * failing the whole statement.
 *
 * That is what the CSV import needs from a bulk insert. It makes the import
 * idempotent — reprocessing a chunk after a crash inserts nothing twice — and
 * it identifies the duplicates for free, since a row the caller sent that does
 * not come back is a row that was already there.
 */
export const insertContactsSkippingDuplicates = (input: ReadonlyArray<NewContact>) =>
  Effect.gen(function* () {
    if (input.length === 0) {
      return [];
    }

    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .insert(contacts)
        .values([...input])
        .onConflictDoNothing({ target: [contacts.tenantId, contacts.email] })
        .returning(),
    );

    return rows.map(toContact);
  });

export const insertImport = (input: NewContactImport) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(contactImports).values(input).returning());

    const row: ContactImportRow | undefined = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return toContactImport(row);
  });

/** The worker has read the file and knows how much work there is. */
export const markImportProcessing = (importId: number, totalRows: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(contactImports)
        .set({ status: "processing", totalRows, startedAt: sql`now()` })
        .where(eq(contactImports.id, importId)),
    );
  }).pipe(Effect.asVoid);

/**
 * Where the import has got to. Every count is absolute rather than a delta:
 * writing the same progress twice then means the same thing as writing it once,
 * which is what a worker that resumes — or retries a chunk — needs.
 */
export const recordImportProgress = (
  importId: number,
  progress: {
    readonly processedRows: number;
    readonly importedCount: number;
    readonly errorCount: number;
    readonly errors: ReadonlyArray<ImportRowError>;
  },
) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(contactImports)
        .set({
          processedRows: progress.processedRows,
          importedCount: progress.importedCount,
          errorCount: progress.errorCount,
          errors: progress.errors.slice(0, storedErrorLimit),
        })
        .where(eq(contactImports.id, importId)),
    );
  }).pipe(Effect.asVoid);

export const completeImport = (importId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(contactImports)
        .set({ status: "completed", finishedAt: sql`now()` })
        .where(eq(contactImports.id, importId)),
    );
  }).pipe(Effect.asVoid);

/** The import as a whole could not be done, as opposed to individual rows. */
export const failImport = (importId: number, reason: string) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(contactImports)
        .set({ status: "failed", failureReason: reason, finishedAt: sql`now()` })
        .where(eq(contactImports.id, importId)),
    );
  }).pipe(Effect.asVoid);

/** Reports whether a row was actually deleted, so a caller can tell a no-op. */
export const deleteContact = (tenantId: number, contactId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .delete(contacts)
        .where(and(eq(contacts.tenantId, tenantId), eq(contacts.id, contactId)))
        .returning({ id: contacts.id }),
    );

    return rows.length > 0;
  });

// The author's name rides along in RETURNING, so a write answers with the wire
// model in the same statement.
const returningNote = {
  ...getTableColumns(contactNotes),
  authorName: sql<
    string | null
  >`(select ${users.name} from ${users} where ${users.id} = ${contactNotes.authorId})`,
};

export const insertNote = (input: NewContactNote) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) =>
      client.insert(contactNotes).values(input).returning(returningNote),
    );

    const row = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return toContactNote(row, row.authorName);
  });

/** None when there is no such note in the tenant — it may be gone by now. */
export const updateNoteBody = (tenantId: number, noteId: number, body: string) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .update(contactNotes)
        .set({ body, updatedAt: sql`now()` })
        .where(and(eq(contactNotes.tenantId, tenantId), eq(contactNotes.id, noteId)))
        .returning(returningNote),
    );

    return Option.fromNullishOr(rows[0]).pipe(
      Option.map((row) => toContactNote(row, row.authorName)),
    );
  });

/** Reports whether a row was actually deleted, so a caller can tell a no-op. */
export const deleteNote = (tenantId: number, noteId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .delete(contactNotes)
        .where(and(eq(contactNotes.tenantId, tenantId), eq(contactNotes.id, noteId)))
        .returning({ id: contactNotes.id }),
    );

    return rows.length > 0;
  });
