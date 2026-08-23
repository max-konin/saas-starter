import type { Membership } from "@repo/contracts/tenants/models";
import type { memberships } from "./schema.ts";

export type MembershipRow = typeof memberships.$inferSelect;
export type NewMembership = typeof memberships.$inferInsert;

/** The surrogate `id` stays internal: consumers address a membership by pair. */
export const toMembership = (row: MembershipRow): Membership => ({
  tenantId: row.tenantId,
  userId: row.userId,
  role: row.role,
  createdAt: row.createdAt,
});
