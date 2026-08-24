import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { StartImportInput } from "@repo/contracts/contacts/inputs";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { Db } from "../../../shared/db/Db.ts";
import { enqueueJob } from "../../jobs/models/mutations.ts";
import { currentTraceparent } from "../../jobs/trace-context.ts";
import { InvalidCsv } from "../errors.ts";
import { contactImportJobType } from "../import/job.ts";
import { hasColumn, parseCsv } from "../import/csv.ts";
import * as ContactMutations from "../models/mutations.ts";

/**
 * Accepts a file and queues the work; it does not do the work.
 *
 * Only what makes the whole upload unusable is checked here — an empty file, or
 * a header with no `email` column, neither of which any amount of processing
 * would fix. Everything else is left to the worker on purpose: validating five
 * thousand rows is exactly the long job this endpoint exists to hand off.
 */
export const startImport = Effect.fn("contacts.startImport")(function* (input: StartImportInput) {
  yield* authorize(ContactsPolicy.canImport);

  const { tenant, user } = yield* AuthContext;

  const table = parseCsv(input.csv);

  if (table.rows.length === 0 || !hasColumn(table.header, "email")) {
    yield* Effect.logInfo("import refused: not a usable CSV", {
      columns: table.header.length,
      rows: table.rows.length,
    });

    return yield* new InvalidCsv();
  }

  const traceparent = yield* currentTraceparent;
  const db = yield* Db;

  const record = yield* db.withTransaction(
    Effect.gen(function* () {
      const created = yield* ContactMutations.insertImport({
        tenantId: tenant.id,
        createdBy: user.id,
        csv: input.csv,
      });

      // The import and the job that processes it commit together. This pairing
      // is the transactional outbox: there is no moment in which an import
      // exists that nothing will ever pick up, and none in which a job points
      // at a row that was rolled back.
      yield* enqueueJob({
        type: contactImportJobType,
        payload: { importId: created.id },
        traceparent,
      });

      return created;
    }),
  );

  yield* Effect.annotateCurrentSpan({ "import.id": record.id, "import.rows": table.rows.length });
  yield* Effect.logInfo("contact import queued", { importId: record.id, rows: table.rows.length });

  return record;
});
