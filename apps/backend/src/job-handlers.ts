import { contactImportJobType } from "./modules/contacts/import/job.ts";
import { processContactImport } from "./modules/contacts/import/process-import.ts";
import type { JobHandlers } from "./modules/jobs/runner.ts";

/**
 * Which handler runs which job type. Assembled here, at the top level, for the
 * same reason the routes are: the jobs module knows nothing about contacts, and
 * the contacts module knows nothing about the worker that runs its imports.
 * This file is the one place that knows both.
 */
export const jobHandlers = {
  [contactImportJobType]: processContactImport,
} as const satisfies JobHandlers;
