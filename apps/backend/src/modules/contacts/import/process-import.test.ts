import { assert, describe, it } from "@effect/vitest";
import type { ImportRowError } from "@repo/contracts/contacts/models";
import { eq } from "drizzle-orm";
import { DateTime, Effect, Option } from "effect";
import { Db, DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { JobPermanentFailure } from "../../jobs/errors.ts";
import type { JobRow } from "../../jobs/models/Job.ts";
import { contactImports } from "../models/schema.ts";
import { insertContactsSkippingDuplicates, insertImport } from "../models/mutations.ts";
import { findImport, listContactsPage } from "../models/queries.ts";
import { contactImportJobType } from "./job.ts";
import { processContactImport } from "./process-import.ts";

const { contacts, memberships, tenants } = fixtures;

useDatabase();

const claimedAt = DateTime.toDateUtc(Option.getOrThrow(DateTime.make("2026-01-01T00:00:00Z")));

/** A claimed job row, as the runner would hand one to the handler. */
const jobFor = (importId: number): JobRow => ({
  id: 1,
  type: contactImportJobType,
  payload: { importId },
  status: "running",
  attempts: 1,
  maxAttempts: 3,
  runAt: claimedAt,
  lockedAt: claimedAt,
  lastError: null,
  traceparent: null,
  createdAt: claimedAt,
});

const startImportOf = (csv: string, tenantId: number = tenants.acme.id) =>
  insertImport({ tenantId, createdBy: memberships.aliceOwnsAcme.userId, csv });

const process = (importId: number) => processContactImport.run(jobFor(importId));

const importOf = (importId: number, tenantId: number = tenants.acme.id) =>
  Effect.map(findImport(tenantId, importId), Option.getOrThrow);

/**
 * A four-row import whose first two rows were written by an attempt that then
 * died: the contacts exist, and the row records `recorded` of them as done.
 * Passing a `recorded` below two is the retry re-reading committed work, which
 * is what "at least once" means in practice.
 */
const crashedHalfway = (recorded: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = Array.from(
      { length: 4 },
      (_, index) => `person${index}@contact.dev,Person,Number${index}`,
    );
    const record = yield* startImportOf(`email,firstName,lastName\n${rows.join("\n")}`);

    yield* insertContactsSkippingDuplicates(
      [0, 1].map((index) => ({
        tenantId: tenants.acme.id,
        email: `person${index}@contact.dev`,
        firstName: "Person",
        lastName: `Number${index}`,
        company: null,
      })),
    );

    yield* db
      .use((client) =>
        client
          .update(contactImports)
          .set({
            status: "processing",
            totalRows: 4,
            processedRows: recorded,
            importedCount: recorded,
          })
          .where(eq(contactImports.id, record.id)),
      )
      .pipe(Effect.asVoid);

    return record;
  });

describe("contact import worker", () => {
  it.effect("imports every valid row and completes", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        "email,firstName,lastName,company\n" +
          "barbara@liskov.dev,Barbara,Liskov,MIT\n" +
          "edsger@dijkstra.dev,Edsger,Dijkstra,",
      );

      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);

      assert.strictEqual(settled.status, "completed");
      assert.strictEqual(settled.totalRows, 2);
      assert.strictEqual(settled.processedRows, 2);
      assert.strictEqual(settled.importedCount, 2);
      assert.strictEqual(settled.errorCount, 0);
      assert.isNotNull(settled.startedAt);
      assert.isNotNull(settled.finishedAt);

      assert.strictEqual(page.total, 5);
      assert.include(
        page.items.map((contact) => contact.email),
        "barbara@liskov.dev",
      );
      assert.strictEqual(
        page.items.find((contact) => contact.email === "edsger@dijkstra.dev")?.company,
        null,
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("reports each bad row with a reason, and imports the rest", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        "email,firstName,lastName\n" +
          "barbara@liskov.dev,Barbara,Liskov\n" +
          "not-an-address,Alan,Kay\n" +
          "edsger@dijkstra.dev,,Dijkstra\n",
      );

      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const reasons = settled.errors.map((error: ImportRowError) => [error.row, error.reason]);

      assert.strictEqual(settled.status, "completed");
      assert.strictEqual(settled.importedCount, 1);
      assert.strictEqual(settled.errorCount, 2);
      assert.deepStrictEqual(reasons, [
        [2, "invalid_email"],
        [3, "missing_field"],
      ]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("reports a row the tenant already has as a duplicate", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        `email,firstName,lastName\n${contacts.ada.email},Ada,Lovelace\nnew@contact.dev,New,Contact`,
      );

      yield* process(record.id);

      const settled = yield* importOf(record.id);

      assert.strictEqual(settled.importedCount, 1);
      assert.deepStrictEqual(settled.errors, [
        { row: 1, email: contacts.ada.email, reason: "duplicate" },
      ]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("reports the second copy of an address inside one file", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        "email,firstName,lastName\ntwice@contact.dev,First,Copy\ntwice@contact.dev,Second,Copy",
      );

      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);

      assert.strictEqual(settled.importedCount, 1);
      assert.strictEqual(settled.errorCount, 1);
      assert.strictEqual(settled.errors[0]?.reason, "duplicate");
      assert.lengthOf(
        page.items.filter((contact) => contact.email === "twice@contact.dev"),
        1,
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an address another tenant has is not a duplicate here", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        `email,firstName,lastName\n${contacts.grace.email},Grace,Hopper`,
        tenants.globex.id,
      );

      yield* process(record.id);

      const settled = yield* importOf(record.id, tenants.globex.id);

      assert.strictEqual(settled.importedCount, 1);
      assert.strictEqual(settled.errorCount, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("resumes where a crashed attempt left off", () =>
    Effect.gen(function* () {
      const record = yield* crashedHalfway(2);

      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);

      assert.strictEqual(settled.status, "completed");
      assert.strictEqual(settled.processedRows, 4);
      // the two the first attempt committed, plus the two this one finished
      assert.strictEqual(settled.importedCount, 4);
      assert.strictEqual(settled.errorCount, 0);
      assert.lengthOf(
        page.items.filter((contact) => contact.email.startsWith("person")),
        4,
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a row re-read after a crash is a duplicate, not a second contact", () =>
    Effect.gen(function* () {
      // the harsher case: the worker committed two rows but died before the
      // progress reached the row, so the retry re-reads work already done
      const record = yield* crashedHalfway(1);

      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);

      assert.strictEqual(settled.status, "completed");
      assert.strictEqual(settled.processedRows, 4);
      // row 2 was already a contact, so it is reported rather than imported
      assert.strictEqual(settled.errorCount, 1);
      assert.strictEqual(settled.errors[0]?.reason, "duplicate");
      assert.lengthOf(
        page.items.filter((contact) => contact.email.startsWith("person")),
        4,
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("processing an already completed import does nothing", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        "email,firstName,lastName\nbarbara@liskov.dev,Barbara,Liskov",
      );

      yield* process(record.id);
      yield* process(record.id);

      const settled = yield* importOf(record.id);
      const page = yield* listContactsPage(tenants.acme.id, 1, 25);

      assert.strictEqual(settled.importedCount, 1);
      assert.lengthOf(
        page.items.filter((contact) => contact.email === "barbara@liskov.dev"),
        1,
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a file whose rows all vanish is failed, not left processing", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf("email,firstName,lastName\n");

      yield* process(record.id);

      const settled = yield* importOf(record.id);

      assert.strictEqual(settled.status, "failed");
      assert.strictEqual(settled.failureReason, "the file contains no rows");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a payload that does not decode is a permanent failure", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        processContactImport.run({ ...jobFor(1), payload: { nonsense: true } }),
      );

      assert.instanceOf(error, JobPermanentFailure);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an import that no longer exists is a permanent failure", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(process(9_999));

      assert.instanceOf(error, JobPermanentFailure);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("giving up on the job marks the import failed", () =>
    Effect.gen(function* () {
      const record = yield* startImportOf(
        "email,firstName,lastName\nbarbara@liskov.dev,Barbara,Liskov",
      );

      yield* processContactImport.onGiveUp(jobFor(record.id), "the database was unreachable");

      const settled = yield* importOf(record.id);

      assert.strictEqual(settled.status, "failed");
      assert.strictEqual(settled.failureReason, "the database was unreachable");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("crosses chunk boundaries, counting every row exactly once", () =>
    Effect.gen(function* () {
      // more than one chunk of 25, with a bad row in the second
      const rows = Array.from({ length: 30 }, (_, index) =>
        index === 27 ? "not-an-address,Bad,Row" : `bulk${index}@contact.dev,Bulk,Number${index}`,
      );
      const record = yield* startImportOf(`email,firstName,lastName\n${rows.join("\n")}`);

      yield* process(record.id);

      const settled = yield* importOf(record.id);

      assert.strictEqual(settled.status, "completed");
      assert.strictEqual(settled.totalRows, 30);
      assert.strictEqual(settled.processedRows, 30);
      assert.strictEqual(settled.importedCount, 29);
      assert.strictEqual(settled.errorCount, 1);
      assert.strictEqual(settled.errors[0]?.row, 28);
    }).pipe(Effect.provide(DbLive)),
  );
});
