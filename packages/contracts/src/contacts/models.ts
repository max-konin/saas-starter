import { Schema } from "effect";

/**
 * A contact belongs to one tenant and to nobody's login: it is plain customer
 * data, unrelated to `users` and to who may sign in. That separation is what
 * makes the CSV import below a data problem rather than an invitation flow.
 */
export const Contact = Schema.Struct({
  id: Schema.Int,
  email: Schema.NonEmptyString,
  firstName: Schema.NonEmptyString,
  lastName: Schema.NonEmptyString,
  company: Schema.NullOr(Schema.String),
  createdAt: Schema.DateFromString,
});

export type Contact = typeof Contact.Type;

/**
 * A page of contacts. The envelope carries `total` because the console cannot
 * derive it — a full page tells it nothing about whether another one follows.
 */
export const ContactsPage = Schema.Struct({
  items: Schema.Array(Contact),
  total: Schema.Int,
  page: Schema.Int,
  pageSize: Schema.Int,
});

export type ContactsPage = typeof ContactsPage.Type;

/**
 * The states an import moves through, in order. Declared here as the single
 * source of truth: the drizzle enum is built from this array, so a state added
 * to the contract is a state the database accepts.
 */
export const importStatuses = ["pending", "processing", "completed", "failed"] as const;

export type ImportStatus = (typeof importStatuses)[number];

/** An import is settled once it can no longer change — the console stops polling. */
export const isSettled = (status: ImportStatus): boolean =>
  status === "completed" || status === "failed";

/**
 * Why one row was not imported. The reasons are a closed set rather than free
 * text so the console can group and explain them, and so the worker cannot leak
 * a database message onto the screen.
 */
export const importRowReasons = ["invalid_email", "missing_field", "duplicate", "bad_row"] as const;

export const ImportRowError = Schema.Struct({
  /** 1-based, counting data rows — the header is row 0 and never reported. */
  row: Schema.Int,
  email: Schema.NullOr(Schema.String),
  reason: Schema.Literals(importRowReasons),
});

export type ImportRowError = typeof ImportRowError.Type;

/**
 * The progress record the console polls. The uploaded CSV itself is stored but
 * never returned: it is worker input, sometimes large, and of no use on screen.
 *
 * `errors` holds the first hundred rejected rows; `errorCount` keeps counting
 * past that, so a file that is wrong in every line reports the truth without
 * carrying a hundred thousand messages through the API.
 */
export const ContactImport = Schema.Struct({
  id: Schema.Int,
  status: Schema.Literals(importStatuses),
  /** Null until the worker has parsed the file and knows how much work there is. */
  totalRows: Schema.NullOr(Schema.Int),
  processedRows: Schema.Int,
  importedCount: Schema.Int,
  errorCount: Schema.Int,
  errors: Schema.Array(ImportRowError),
  /** Set when the import as a whole failed, as opposed to individual rows. */
  failureReason: Schema.NullOr(Schema.String),
  createdAt: Schema.DateFromString,
  startedAt: Schema.NullOr(Schema.DateFromString),
  finishedAt: Schema.NullOr(Schema.DateFromString),
});

export type ContactImport = typeof ContactImport.Type;

/**
 * A member's remark about a contact. `authorId` is what the edit and delete
 * rules read, so it travels with the note: the console decides what to offer
 * from the same field the API decides what to refuse.
 */
export const ContactNote = Schema.Struct({
  id: Schema.Int,
  contactId: Schema.Int,
  authorId: Schema.Int,
  authorName: Schema.NullOr(Schema.String),
  body: Schema.NonEmptyString,
  createdAt: Schema.DateFromString,
  updatedAt: Schema.DateFromString,
});

export type ContactNote = typeof ContactNote.Type;
