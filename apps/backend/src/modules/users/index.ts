/**
 * What other modules may use from users: the table, which memberships, contacts
 * and notes reference and join for names. Everything not exported here is the
 * module's own business — `bun run check:architecture` holds other modules to that.
 */
export { users } from "./models/schema.ts";
