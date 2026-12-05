/**
 * What other modules may use from tenants: the table, which tenant-scoped rows
 * reference. Everything not exported here is the module's own business —
 * `bun run check:architecture` holds other modules to that.
 */
export { tenants } from "./models/schema.ts";
