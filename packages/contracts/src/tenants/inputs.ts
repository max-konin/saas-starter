import { Schema } from "effect";
import { Role } from "./models.ts";

/** Identifiers on the wire: positive integers, whether in a body or a path. */
export const Id = Schema.Int.check(Schema.isGreaterThan(0));

export const IdFromString = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0));

/**
 * URL-facing and stored unbounded otherwise, so the contract is where the
 * format lives: lowercase, digits, single hyphens, bounded length. The database
 * enforces the same rule with a CHECK constraint — the contract keeps bad input
 * out, the constraint keeps bad data out.
 */
export const TenantSlug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(60),
);

export const TenantName = Schema.NonEmptyString.check(Schema.isMaxLength(120));

export const CreateTenantInput = Schema.Struct({
  name: TenantName,
  slug: TenantSlug,
});

export type CreateTenantInput = typeof CreateTenantInput.Type;

export const AddMemberInput = Schema.Struct({
  userId: Id,
  role: Schema.optional(Role),
});

export type AddMemberInput = typeof AddMemberInput.Type;

export const UpdateMemberRoleInput = Schema.Struct({ role: Role });

export type UpdateMemberRoleInput = typeof UpdateMemberRoleInput.Type;

export const MemberParams = Schema.Struct({ userId: IdFromString });
