import type { Member } from "@repo/contracts/tenants/models";
import { and, eq, getTableColumns } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { users } from "../../users/models/schema.ts";
import { memberships, tenants } from "./schema.ts";
import { toTenant } from "./Tenant.ts";

/** The tenants the user belongs to — the collection is always caller-scoped. */
export const listTenantsFor = (userId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) =>
      client
        .select(getTableColumns(tenants))
        .from(tenants)
        .innerJoin(memberships, eq(memberships.tenantId, tenants.id))
        .where(eq(memberships.userId, userId)),
    );

    return rows.map(toTenant);
  });

export const findMembership = (tenantId: number, userId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) =>
      client
        .select()
        .from(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId)))
        .limit(1),
    );

    return Option.fromNullishOr(rows[0]);
  });

/**
 * Selected straight into the shape the contract declares, so a change to
 * `Member` is a compile error here rather than a surprise on the wire.
 */
export const listMembers = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select({
          userId: memberships.userId,
          email: users.email,
          name: users.name,
          role: memberships.role,
          joinedAt: memberships.createdAt,
        })
        .from(memberships)
        .innerJoin(users, eq(memberships.userId, users.id))
        .where(eq(memberships.tenantId, tenantId)),
    );

    return rows satisfies ReadonlyArray<Member>;
  });

/**
 * Counts the tenant's owners while locking their rows for the rest of the
 * transaction. The last-owner invariant is check-then-write; without the lock,
 * two concurrent removals both count two owners and both proceed. Outside a
 * transaction the lock is released immediately and this is a plain count.
 */
export const lockOwners = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.role, "owner")))
        .for("update"),
    );

    return rows.length;
  });
