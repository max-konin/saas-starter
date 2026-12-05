/**
 * What other modules may use from jobs: queue a job with the trace of the
 * request behind it, and write a handler the runner can call. Everything not
 * exported here is the runner's own business and may change without notice —
 * `bun run check:architecture` holds other modules to that.
 */
export { JobPermanentFailure, JobRetryableFailure } from "./errors.ts";
export type { JobRow } from "./models/Job.ts";
export { enqueueJob } from "./models/mutations.ts";
// the table, for tests that check a job was queued alongside the row it serves
export { jobs } from "./models/schema.ts";
export type { JobHandler } from "./runner.ts";
export { currentTraceparent } from "./trace-context.ts";
