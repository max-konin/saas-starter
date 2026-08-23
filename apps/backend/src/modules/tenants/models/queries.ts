import { and, count, eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { users } from "../../users/models/schema.ts";
import { memberships, tenants } from "./schema.ts";

export const listTenants = Effect.gen(function* () {
  const db = yield* Db;

  return yield* db.use((client) => client.select().from(tenants));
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

export const listMembers = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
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
  });

export const countOwners = (tenantId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client
        .select({ value: count() })
        .from(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.role, "owner"))),
    );

    return rows[0]?.value ?? 0;
  });
