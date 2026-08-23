import { Schema } from "effect";
import { roles } from "../../../shared/auth/roles.ts";
import type { memberships, membershipRole } from "./schema.ts";

export type Membership = typeof memberships.$inferSelect;
export type NewMembership = typeof memberships.$inferInsert;
export type MembershipRole = (typeof membershipRole.enumValues)[number];

export const AddMemberInput = Schema.Struct({
  userId: Schema.Int,
  role: Schema.optional(Schema.Literals(roles)),
});

export type AddMemberInput = typeof AddMemberInput.Type;

export const UpdateMemberRoleInput = Schema.Struct({
  role: Schema.Literals(roles),
});
