import { importStatuses } from "@repo/contracts/contacts/models";
import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../../users/models/schema.ts";
import { tenants } from "../../tenants/models/schema.ts";

export const contacts = pgTable(
  "contacts",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    tenantId: bigint("tenant_id", { mode: "number" })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 320 }).notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    company: varchar("company", { length: 200 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // The email is unique per tenant, not globally: two tenants keeping the same
    // customer is normal. This constraint is also what makes the CSV import
    // idempotent — a re-run inserts nothing it inserted before.
    unique().on(table.tenantId, table.email),
    // serves the paged listing, which orders within one tenant
    index("contacts_tenant_id_id_idx").on(table.tenantId, table.id),
  ],
);

// the states the contract declares, so a status the API can report is a status
// the database accepts
export const contactImportStatus = pgEnum("contact_import_status", importStatuses);

export const contactImports = pgTable(
  "contact_imports",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    tenantId: bigint("tenant_id", { mode: "number" })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    createdBy: bigint("created_by", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: contactImportStatus("status").notNull().default("pending"),
    /**
     * The uploaded file, kept as it arrived. It is worker input rather than
     * something to show, and never leaves through the API.
     *
     * Storing it is what makes the import restartable: a worker that dies
     * halfway re-reads the file and continues from `processed_rows`, with no
     * file storage to arrange and nothing to clean up when a tenant is deleted.
     */
    csv: text("csv").notNull(),
    /** Null until the worker has parsed the file and knows how much work there is. */
    totalRows: integer("total_rows"),
    processedRows: integer("processed_rows").notNull().default(0),
    importedCount: integer("imported_count").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    /**
     * The first hundred rejected rows. `error_count` keeps counting past that,
     * so a file that is wrong in every line reports the truth without carrying
     * a hundred thousand messages through the API.
     */
    errors: jsonb("errors").notNull().default([]),
    /** Set when the import as a whole failed, as opposed to individual rows. */
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("contact_imports_tenant_id_id_idx").on(table.tenantId, table.id)],
);

export const contactNotes = pgTable(
  "contact_notes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    // denormalised from the contact so every query scopes by tenant the same way
    tenantId: bigint("tenant_id", { mode: "number" })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    contactId: bigint("contact_id", { mode: "number" })
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    /** Who wrote it — the field the edit and delete rules are decided on. */
    authorId: bigint("author_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // serves the per-contact listing, which orders by id
  (table) => [index("contact_notes_contact_id_id_idx").on(table.contactId, table.id)],
);
