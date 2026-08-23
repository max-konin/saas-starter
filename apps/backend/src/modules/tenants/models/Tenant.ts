import type { Tenant } from "@repo/contracts/tenants/models";
import type { tenants } from "./schema.ts";

export type TenantRow = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;

/**
 * Storage row to wire model. The mapping is explicit so a column can be added,
 * renamed or kept internal without any of it reaching a consumer.
 */
export const toTenant = (row: TenantRow): Tenant => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  createdAt: row.createdAt,
});
