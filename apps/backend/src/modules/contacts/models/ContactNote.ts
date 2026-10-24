import type { ContactNote } from "@repo/contracts/contacts/models";
import type { contactNotes } from "./schema.ts";

export type ContactNoteRow = typeof contactNotes.$inferSelect;
export type NewContactNote = typeof contactNotes.$inferInsert;

/** Storage row plus the author's name, joined from `users`, to wire model. */
export const toContactNote = (row: ContactNoteRow, authorName: string | null): ContactNote => ({
  id: row.id,
  contactId: row.contactId,
  authorId: row.authorId,
  authorName,
  body: row.body,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});
