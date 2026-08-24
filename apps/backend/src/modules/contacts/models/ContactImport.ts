import type { ContactImport, ImportRowError } from "@repo/contracts/contacts/models";
import type { contactImports } from "./schema.ts";

export type ContactImportRow = typeof contactImports.$inferSelect;
export type NewContactImport = typeof contactImports.$inferInsert;

/** How many rejected rows are kept in full; past this only the count grows. */
export const storedErrorLimit = 100;

/**
 * Storage row to wire model. Note what is missing: `csv`. The uploaded file is
 * worker input — sometimes half a megabyte of it — and of no use on screen, so
 * it stays in the row it was written to.
 */
export const toContactImport = (row: ContactImportRow): ContactImport => ({
  id: row.id,
  status: row.status,
  totalRows: row.totalRows,
  processedRows: row.processedRows,
  importedCount: row.importedCount,
  errorCount: row.errorCount,
  errors: row.errors as ReadonlyArray<ImportRowError>,
  failureReason: row.failureReason,
  createdAt: row.createdAt,
  startedAt: row.startedAt,
  finishedAt: row.finishedAt,
});
