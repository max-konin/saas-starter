import type { Contact } from "@repo/contracts/contacts/models";
import type { contacts } from "./schema.ts";

export type ContactRow = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;

/** Storage row to wire model, spelled out so the two can move independently. */
export const toContact = (row: ContactRow): Contact => ({
  id: row.id,
  email: row.email,
  firstName: row.firstName,
  lastName: row.lastName,
  company: row.company,
  createdAt: row.createdAt,
});
