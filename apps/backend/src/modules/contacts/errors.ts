import { Data } from "effect";

/**
 * What can go wrong in this module, in the module's own words. Status codes are
 * decided once, in `http/errors.ts`, so everything behind that line stays
 * testable without a server.
 */
export class ContactEmailTaken extends Data.TaggedError("ContactEmailTaken")<{}> {}

export class ContactNotFound extends Data.TaggedError("ContactNotFound")<{}> {}

export class NoteNotFound extends Data.TaggedError("NoteNotFound")<{}> {}

export class ImportNotFound extends Data.TaggedError("ImportNotFound")<{}> {}

/**
 * The upload is not a CSV this endpoint can begin at all — empty, or without
 * the one column an import cannot do without. Rows that are individually wrong
 * are not this: those are the worker's business, and are reported per row.
 */
export class InvalidCsv extends Data.TaggedError("InvalidCsv")<{}> {}
