import { Schema } from "effect";
import { Role } from "./models.ts";

export const CreateTenantInput = Schema.Struct({
  name: Schema.NonEmptyString,
  slug: Schema.NonEmptyString,
});

export type CreateTenantInput = typeof CreateTenantInput.Type;

export const AddMemberInput = Schema.Struct({
  userId: Schema.Int,
  role: Schema.optional(Role),
});

export type AddMemberInput = typeof AddMemberInput.Type;

export const UpdateMemberRoleInput = Schema.Struct({ role: Role });

export type UpdateMemberRoleInput = typeof UpdateMemberRoleInput.Type;

export const MemberParams = Schema.Struct({ userId: Schema.FiniteFromString });
