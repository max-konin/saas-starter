import type { jobs } from "./schema.ts";

export type JobRow = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;

/**
 * There is no wire model here on purpose: jobs are infrastructure, not part of
 * the API. Nothing outside the worker and the module that enqueued a job needs
 * to see one.
 */
