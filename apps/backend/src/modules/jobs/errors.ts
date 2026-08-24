import { Data } from "effect";

/**
 * The job cannot succeed however often it is tried: a payload that does not
 * decode, a job type nobody handles, an entity that has been deleted. Retrying
 * it wastes the queue's capacity, so the runner fails it immediately.
 */
export class JobPermanentFailure extends Data.TaggedError("JobPermanentFailure")<{
  readonly reason: string;
}> {}

/**
 * The attempt failed but another one might not: a database that was briefly
 * unreachable, a lock that could not be taken. Anything unexpected — a defect —
 * is treated the same way, because a bug that is not understood is not a reason
 * to throw the job away.
 */
export class JobRetryableFailure extends Data.TaggedError("JobRetryableFailure")<{
  readonly reason: string;
}> {}
