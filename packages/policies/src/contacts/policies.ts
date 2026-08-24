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
