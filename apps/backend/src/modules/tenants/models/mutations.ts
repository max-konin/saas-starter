import { and, eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import type { Role } from "@repo/policies/roles";
import { toMembership, type MembershipRow, type NewMembership } from "./Membership.ts";
import { memberships, tenants } from "./schema.ts";
import { toTenant, type NewTenant, type TenantRow } from "./Tenant.ts";

export const insertTenant = (input: NewTenant) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(tenants).values(input).returning());

    const row: TenantRow | undefined = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return toTenant(row);
  });

export const deleteTenant = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) => client.delete(tenants).where(eq(tenants.id, tenantId)));
  }).pipe(Effect.asVoid);

/**
 * Reports whether a row was actually deleted, so a caller can tell a removal
 * from a no-op — under concurrency the membership may already be gone.
 */
export const removeMember = (tenantId: number, userId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .delete(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId)))
        .returning({ userId: memberships.userId }),
    );

    return rows.length > 0;
  });

export const updateMemberRole = (tenantId: number, userId: number, role: Role) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .update(memberships)
        .set({ role })
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId)))
        .returning(),
    );

    return Option.fromNullishOr(rows[0]).pipe(Option.map(toMembership));
  });

export const addMember = (input: NewMembership) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(memberships).values(input).returning());

    const row: MembershipRow | undefined = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return toMembership(row);
  });
