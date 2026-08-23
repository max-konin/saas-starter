import { roles, type Role as RoleType } from "@repo/policies/roles";
import { Schema } from "effect";

export const Role = Schema.Literals(roles);

export type Role = RoleType;

/**
 * Wire models are declared here, not inferred from the database rows. The
 * storage layout is free to change — add a column, rename one, keep an internal
 * field — without any of it reaching a consumer, and dates are encoded as
 * strings on the way out and decoded back on the way in.
 */
export const Tenant = Schema.Struct({
  id: Schema.Int,
  name: Schema.NonEmptyString,
  slug: Schema.NonEmptyString,
  createdAt: Schema.DateFromString,
});

export type Tenant = typeof Tenant.Type;

export const Membership = Schema.Struct({
  tenantId: Schema.Int,
  userId: Schema.Int,
  role: Role,
  createdAt: Schema.DateFromString,
});

export type Membership = typeof Membership.Type;

/** A member as the console lists them: the membership joined with the user. */
export const Member = Schema.Struct({
  userId: Schema.Int,
  email: Schema.NonEmptyString,
  name: Schema.NullOr(Schema.String),
  role: Role,
  joinedAt: Schema.DateFromString,
});

export type Member = typeof Member.Type;
