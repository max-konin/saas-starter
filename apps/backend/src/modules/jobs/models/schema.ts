import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * The states a job moves through. `queued` is the only one a worker claims
 * from; a retry goes back to it, which is why there is no separate "retrying".
 */
export const jobStatuses = ["queued", "running", "succeeded", "failed"] as const;

export type JobStatus = (typeof jobStatuses)[number];

export const jobStatus = pgEnum("job_status", jobStatuses);

export const jobs = pgTable(
  "jobs",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    /** Which handler runs this job, e.g. "contacts.import". */
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    status: jobStatus("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    /** Not before this moment — how a retry backs off, and how a job is delayed. */
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lastError: text("last_error"),
    /**
     * The W3C trace context of the request that enqueued this job. The worker
     * parents its own span on it, so the click that caused the work and the work
     * itself are one trace even though they happen in different processes,
     * minutes apart.
     */
    traceparent: text("traceparent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // exactly the claim query's predicate and order: one index serves the only
  // hot path this table has
  (table) => [index("jobs_claim_idx").on(table.status, table.runAt, table.id)],
);
