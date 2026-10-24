import { Schema } from "effect";
import { IdFromString } from "../ids.ts";

/**
 * Deliberately permissive: one `@`, something on either side, no whitespace.
 * A stricter pattern rejects addresses that exist, and this is a CRM — the
 * cost of a wrong address is a bounced email, not a security hole. The same
 * rule is what the CSV import applies per row.
 */
export const ContactEmail = Schema.String.check(
  Schema.isPattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  Schema.isMaxLength(320),
);

export const ContactName = Schema.NonEmptyString.check(Schema.isMaxLength(100));

export const CompanyName = Schema.NonEmptyString.check(Schema.isMaxLength(200));

export const CreateContactInput = Schema.Struct({
  email: ContactEmail,
  firstName: ContactName,
  lastName: ContactName,
  company: Schema.optional(CompanyName),
});

export type CreateContactInput = typeof CreateContactInput.Type;

export const ContactParams = Schema.Struct({ contactId: IdFromString });

/**
 * Page size is not a parameter: it is a server decision, so a caller cannot ask
 * for the whole table in one request. Absent `page` means the first one.
 */
export const ContactsPageQuery = Schema.Struct({ page: Schema.optional(IdFromString) });

/**
 * The CSV arrives as text in a JSON body rather than as a multipart upload. The
 * console reads the picked file in the browser and posts its contents, which
 * keeps one transport for the whole API and one code path for the import.
 *
 * The ceiling is 512 KB — around five thousand contacts, well past what this
 * template needs to demonstrate, and small enough to keep in a row.
 */
export const StartImportInput = Schema.Struct({
  csv: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(524_288)),
});

export type StartImportInput = typeof StartImportInput.Type;

export const ImportParams = Schema.Struct({ importId: IdFromString });

// at least one visible character: a note of nothing but spaces is not a note
export const NoteBody = Schema.String.check(Schema.isPattern(/\S/), Schema.isMaxLength(2000));

export const ContactNoteInput = Schema.Struct({ body: NoteBody });

export type ContactNoteInput = typeof ContactNoteInput.Type;

export const NoteParams = Schema.Struct({ contactId: IdFromString, noteId: IdFromString });
