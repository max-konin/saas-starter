import { assert, describe, it } from "@effect/vitest";
import { eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { Db, DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { jobs } from "../../jobs/models/schema.ts";
import { InvalidCsv } from "../errors.ts";
import { contactImportJobType } from "../import/job.ts";
import { findImport } from "../models/queries.ts";
import { startImport } from "./start-import.ts";

const { memberships, tenants } = fixtures;

const csv = "email,firstName,lastName\nada@new.dev,Ada,Lovelace\ngrace@new.dev,Grace,Hopper";

const queuedJobs = Effect.gen(function* () {
  const db = yield* Db;

  return yield* db.use((client) =>
    client.select().from(jobs).where(eq(jobs.type, contactImportJobType)),
  );
});

useDatabase();

describe("start-import use-case", () => {
  it.effect("an admin queues an import, and the job is created with it", () =>
    Effect.gen(function* () {
      const record = yield* Effect.provide(
        startImport({ csv }),
        asMember(memberships.bobAdminAtAcme),
      );

      assert.strictEqual(record.status, "pending");
      assert.strictEqual(record.processedRows, 0);
      assert.isNull(record.totalRows);

      // the outbox: the import and the job it needs exist together
      const queued = yield* queuedJobs;

      assert.lengthOf(queued, 1);
      assert.deepStrictEqual(queued[0]?.payload, { importId: record.id });
      assert.strictEqual(queued[0]?.status, "queued");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("carries the request's trace onto the job, so the worker can join it", () =>
    Effect.gen(function* () {
      yield* Effect.provide(startImport({ csv }), asMember(memberships.bobAdminAtAcme));

      const span = yield* Effect.currentSpan;
      const queued = yield* queuedJobs;

      // W3C traceparent, carrying the trace this request belongs to: the worker
      // decodes it minutes later and parents its own span on it, which is what
      // puts the click and the work it caused on one trace
      assert.match(queued[0]?.traceparent ?? "", /^00-[0-9a-f]{32}-[0-9a-f]{16}-0[01]$/);
      assert.include(queued[0]?.traceparent ?? "", span.traceId);
    }).pipe(Effect.withSpan("test.request"), Effect.provide(DbLive)),
  );

  it.effect("a member may not import", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(startImport({ csv }), asMember(memberships.carolMemberAtAcme)),
      );

      assert.instanceOf(error, NotPermitted);

      // nothing was queued for a refused request
      assert.lengthOf(yield* queuedJobs, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a file without an email column is refused before anything is queued", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          startImport({ csv: "name,company\nAda,Engines" }),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, InvalidCsv);
      assert.lengthOf(yield* queuedJobs, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a file with a header and no rows is refused", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          startImport({ csv: "email,firstName,lastName\n" }),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, InvalidCsv);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("rows that are individually wrong are the worker's business, not this", () =>
    Effect.gen(function* () {
      // every row here is invalid, and the import is still accepted: what is
      // wrong with them is reported per row, once the worker has looked
      const record = yield* Effect.provide(
        startImport({ csv: "email,firstName,lastName\nnot-an-address,,\n,,," }),
        asMember(memberships.aliceOwnsAcme),
      );

      assert.strictEqual(record.status, "pending");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("the import is visible to the tenant that started it, and only that one", () =>
    Effect.gen(function* () {
      const record = yield* Effect.provide(
        startImport({ csv }),
        asMember(memberships.aliceOwnsAcme),
      );

      const own = yield* findImport(tenants.acme.id, record.id);
      const foreign = yield* findImport(tenants.globex.id, record.id);

      assert.isTrue(Option.isSome(own));
      assert.isTrue(Option.isNone(foreign));
    }).pipe(Effect.provide(DbLive)),
  );
});
