import type { ImportRowError } from "@repo/contracts/contacts/models";
import { Effect, Option, Result, Schema } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { JobPermanentFailure, JobRetryableFailure } from "../../jobs/errors.ts";
import type { JobRow } from "../../jobs/models/Job.ts";
import type { JobHandler } from "../../jobs/runner.ts";
import type { NewContact } from "../models/Contact.ts";
import { storedErrorLimit, type ContactImportRow } from "../models/ContactImport.ts";
import * as ContactMutations from "../models/mutations.ts";
import { findImportForProcessing } from "../models/queries.ts";
import { parseCsv } from "./csv.ts";
import { readRow, type ValidRow } from "./rows.ts";

/**
 * How many rows are written per transaction. Small enough that a crash costs
 * little and progress on screen moves visibly; large enough that a file of a
 * few thousand rows is not a few thousand round trips.
 */
const chunkSize = 25;

const ImportPayload = Schema.Struct({
  importId: Schema.Int.check(Schema.isGreaterThan(0)),
});

const decodePayload = Schema.decodeUnknownResult(ImportPayload);

interface Progress {
  readonly processedRows: number;
  readonly importedCount: number;
  readonly errorCount: number;
  readonly errors: ReadonlyArray<ImportRowError>;
}

/** Splits an array into runs of at most `size`. */
const chunk = <A>(items: ReadonlyArray<A>, size: number): ReadonlyArray<ReadonlyArray<A>> => {
  const chunks: Array<ReadonlyArray<A>> = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
};

/**
 * Writes one chunk and the progress it produced in a single transaction.
 *
 * Insert-and-record together is what makes a crash cheap: either both landed
 * or neither did, so `processed_rows` never claims work that was not written,
 * and never hides work that was.
 */
const writeChunk = (
  record: ContactImportRow,
  rows: ReadonlyArray<ValidRow>,
  rejected: ReadonlyArray<ImportRowError>,
  before: Progress,
  processedRows: number,
) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.withTransaction(
      Effect.gen(function* () {
        const candidates: ReadonlyArray<NewContact> = rows.map((valid) => ({
          ...valid.contact,
          tenantId: record.tenantId,
        }));

        const inserted = yield* ContactMutations.insertContactsSkippingDuplicates(candidates);

        // What came back is what was created; a row the database kept quiet
        // about was already there. Each insertion is matched to the first row
        // that asked for it and then consumed, so a file that lists the same
        // address twice reports its second copy — one insertion cannot account
        // for two rows.
        const unclaimed = new Set(inserted.map((contact) => contact.email));

        const duplicates = rows
          .filter((valid) => !unclaimed.delete(valid.contact.email))
          .map((valid): ImportRowError => ({
            row: valid.row,
            email: valid.contact.email,
            reason: "duplicate",
          }));

        const failures = [...rejected, ...duplicates].toSorted(
          (left, right) => left.row - right.row,
        );

        const progress: Progress = {
          processedRows,
          importedCount: before.importedCount + inserted.length,
          errorCount: before.errorCount + failures.length,
          errors: [...before.errors, ...failures].slice(0, storedErrorLimit),
        };

        yield* ContactMutations.recordImportProgress(record.id, progress);

        return progress;
      }),
    );
  });

/**
 * Turns an uploaded file into contacts.
 *
 * Not a use-case: it runs without an `AuthContext` and authorizes nothing. The
 * decision to allow this import was made when it was queued — by a person, with
 * a role — and re-checking it here would ask a question with nobody to answer
 * it. That is what makes it a job rather than a request, and why it lives under
 * `import/` instead of `use-cases/`.
 */
const process = Effect.fn("contacts.processImport")(function* (job: JobRow) {
  const payload = decodePayload(job.payload);

  if (Result.isFailure(payload)) {
    return yield* new JobPermanentFailure({ reason: "import job payload does not decode" });
  }

  const importId = payload.success.importId;

  yield* Effect.annotateCurrentSpan({ "import.id": importId });

  const found = yield* findImportForProcessing(importId);

  if (Option.isNone(found)) {
    return yield* new JobPermanentFailure({ reason: `import ${importId} no longer exists` });
  }

  const record = found.value;

  // A settled import is not work: the queue delivers at least once, and a
  // redelivery after a slow acknowledgement must not run the file again.
  if (record.status === "completed" || record.status === "failed") {
    yield* Effect.logInfo("import already settled, nothing to do", {
      importId,
      status: record.status,
    });

    return;
  }

  const table = parseCsv(record.csv);

  if (table.rows.length === 0) {
    yield* ContactMutations.failImport(importId, "the file contains no rows");

    return;
  }

  if (record.status === "pending") {
    yield* ContactMutations.markImportProcessing(importId, table.rows.length);
  }

  // Resume: rows the previous attempt committed are already contacts, and the
  // counts it recorded are carried forward so this attempt keeps adding to
  // them rather than starting over.
  const offset = record.processedRows;

  let progress: Progress = {
    processedRows: offset,
    importedCount: record.importedCount,
    errorCount: record.errorCount,
    errors: record.errors as ReadonlyArray<ImportRowError>,
  };

  if (offset > 0) {
    yield* Effect.logInfo("resuming import", { importId, from: offset });
  }

  const read = readRow(table.header);
  const remaining = table.rows.slice(offset);

  let processed = offset;

  for (const rows of chunk(remaining, chunkSize)) {
    const outcomes = rows.map((row, index) => read(row, processed + index));

    processed += rows.length;

    progress = yield* writeChunk(
      record,
      outcomes.filter(Result.isSuccess).map((outcome) => outcome.success),
      outcomes.filter(Result.isFailure).map((outcome) => outcome.failure),
      progress,
      processed,
    );
  }

  yield* ContactMutations.completeImport(importId);

  yield* Effect.logInfo("import completed", {
    importId,
    imported: progress.importedCount,
    rejected: progress.errorCount,
  });
});

/**
 * A database failure is not the import's fault and not permanent: the queue
 * backs off and tries again, from wherever the last committed chunk left it.
 * The stored reason stays generic — it is shown to whoever uploaded the file.
 */
const run: JobHandler["run"] = (job) =>
  process(job).pipe(
    Effect.catchTag("DbError", (error) =>
      Effect.logError("import chunk failed", { jobId: job.id, cause: error.cause }).pipe(
        Effect.andThen(
          new JobRetryableFailure({ reason: "a database error interrupted the import" }),
        ),
      ),
    ),
  );

/**
 * When the queue gives up, whoever is watching the import is told so. Without
 * this the console would poll a `processing` row for ever.
 */
const onGiveUp: NonNullable<JobHandler["onGiveUp"]> = (job, reason) =>
  Effect.gen(function* () {
    const payload = decodePayload(job.payload);

    if (Result.isFailure(payload)) {
      return;
    }

    yield* ContactMutations.failImport(payload.success.importId, reason);
  });

export const processContactImport = { run, onGiveUp } as const satisfies JobHandler;
