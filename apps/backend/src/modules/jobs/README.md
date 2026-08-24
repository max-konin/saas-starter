# Jobs

A work queue built on the database that is already there.

Something has to happen after the response is sent — a file to process, a mail
to send, a report to build. This module is the smallest thing that does that
honestly: no broker, no scheduler, no second datastore to keep in step.

## Why Postgres

The alternative to a queue in the database is a queue beside it, and the moment
there are two systems there is a gap between them. A row is written, the broker
publishes, and one of the two fails: now a contact import exists that nothing
will ever process, or a job runs against a row that was rolled back.

Enqueueing happens in the caller's own transaction:

```ts
db.withTransaction(
  Effect.gen(function* () {
    const record = yield* insertContactImport({ ... });

    yield* enqueueJob({ type: "contacts.import", payload: { importId: record.id } });
  }),
);
```

The work and the reason for it commit together or not at all. That pairing —
the transactional outbox — is the whole reason the queue lives here.

The cost is that this queue does not scale the way a broker does. It is fine
for thousands of jobs an hour on one Postgres, which is more than most products
ever need; if a service outgrows it, the seam to replace is `claimNextJob`.

## Claiming: `FOR UPDATE SKIP LOCKED`

```sql
SELECT id FROM jobs
WHERE (status = 'queued' AND run_at <= now())
   OR (status = 'running' AND locked_at < now() - lease)
ORDER BY run_at, id
LIMIT 1
FOR UPDATE SKIP LOCKED
```

`SKIP LOCKED` is what makes this safe from any number of workers at once: a
worker that finds a row locked steps over it instead of waiting behind it. The
select and the `UPDATE ... SET status = 'running'` are one transaction, so a
worker that dies mid-claim rolls back and the job stays available.

Two workers therefore never run the same job, and adding workers adds
throughput — there is a test for both (`models/queries.test.ts`).

## The lease

The row lock lives only as long as the claiming transaction, and processing
happens after it commits. A worker killed while processing leaves a row marked
`running` that no lock protects and nobody is working on.

`locked_at` is that job's lease. Once it ages past `staleAfter` the job is
claimable again, which is why `staleAfter` must comfortably exceed the longest
a job may legitimately take. Reclaiming counts as an attempt, so a job that
kills its worker every time still runs out of attempts instead of looping
forever.

## One clock

Every moment the queue reasons about — what is due, when a lease expired, when
a retry may start — is `now()` in the database. Workers do not share a clock
with Postgres, or with each other, and a queue that mixed the two would run
jobs slightly early or late for reasons nobody could reproduce.

## Failure

A handler distinguishes two failures, and defects are a third:

| Outcome               | What it means                          | What the queue does                              |
| --------------------- | -------------------------------------- | ------------------------------------------------ |
| `JobPermanentFailure` | no number of retries would help        | fails the job immediately                        |
| `JobRetryableFailure` | this attempt failed; another might not | retries with backoff                             |
| a defect              | a bug nobody predicted                 | retries — a bug is not a reason to drop the work |

Retries back off exponentially from `backoffBase`, and stop at `maxAttempts`.
When the queue gives up it calls the handler's `onGiveUp`, which is how a
feature records its own outcome — an import that will never finish is marked
failed rather than left spinning in the console forever.

## Where it runs

The loop is a layer, so where it runs is a deployment decision and nothing in
the handlers changes with it:

- **In the API process** (default). `INLINE_WORKER` is true, `index.ts` merges
  the runner in beside the HTTP server. One command in development, one process
  in the e2e suite.
- **On its own** (`bun run worker`). Set `INLINE_WORKER=false` on the API and
  run `worker.ts` beside it. Background work then scales — and fails — apart
  from serving requests.

## Tracing

A job stores the `traceparent` of the request that enqueued it, and the worker
parents its span on it. A click in the console and the work it caused minutes
later in another process are one trace in Tempo, which is the only way to
answer "what happened to my import" without correlating logs by hand.

## Adding a job type

1. Write the handler where the work belongs — in that feature's module, not
   here. This module knows nothing about contacts, and contacts knows nothing
   about the worker.
2. Register it in `src/job-handlers.ts`, the one file that knows both.
3. Enqueue it inside the transaction that creates whatever it is about.

An unregistered type is a permanent failure, not a retry: a job type is code,
and no amount of waiting will deploy it.
