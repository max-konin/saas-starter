import { hasMinRole, type Actor } from "../roles.ts";

export const ContactsPolicy = {
  // Contacts are the tenant's shared address book: membership is the permission
  // to read it, and to add to it.
  canView: (_actor: Actor) => true,

  canCreate: (_actor: Actor) => true,

  // Destructive and bulk operations ask for more. Deleting a contact loses data
  // nobody else can restore, and an import writes hundreds of rows in one go —
  // both are admin work, not something a member does by accident.
  canDelete: (actor: Actor) => hasMinRole(actor.role, "admin"),

  canImport: (actor: Actor) => hasMinRole(actor.role, "admin"),
} as const;

/**
 * The part of a note its rules read. Stated as a shape rather than the wire
 * model so the package stays a leaf — the API passes its row, the console the
 * note it rendered.
 */
export type NoteAuthorship = {
  readonly authorId: number;
};

// A note is somebody's words: its author may change them, and so may an admin,
// who moderates the tenant's address book. A member may not touch a colleague's.
const isAuthorOrAdmin = (note: NoteAuthorship) => (actor: Actor) =>
  note.authorId === actor.userId || hasMinRole(actor.role, "admin");

export const ContactNotesPolicy = {
  // notes are part of the shared address book, readable and writable by members
  canView: (_actor: Actor) => true,

  canCreate: (_actor: Actor) => true,

  // the same rule today, two addresses so either can change alone
  canEdit: isAuthorOrAdmin,

  canDelete: isAuthorOrAdmin,
} as const;
