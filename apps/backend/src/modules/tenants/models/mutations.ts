import { and, eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import type { Membership, MembershipRole, NewMembership } from "./Membership.ts";
import { memberships, tenants } from "./schema.ts";
import type { NewTenant, Tenant } from "./Tenant.ts";

export const insertTenant = (input: NewTenant) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(tenants).values(input).returning());

    const tenant: Tenant | undefined = rows[0];

    if (tenant === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return tenant;
  });

export const deleteTenant = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) => client.delete(tenants).where(eq(tenants.id, tenantId)));
  }).pipe(Effect.asVoid);

export const removeMember = (tenantId: number, userId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .delete(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId))),
    );
  }).pipe(Effect.asVoid);

export const updateMemberRole = (tenantId: number, userId: number, role: MembershipRole) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .update(memberships)
        .set({ role })
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId)))
        .returning(),
    );

    return Option.fromNullishOr(rows[0]);
  });

export const addMember = (input: NewMembership) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(memberships).values(input).returning());

    const membership: Membership | undefined = rows[0];

    if (membership === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return membership;
  });
