import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { addMember } from "../models/mutations.ts";
import { changeMemberRole } from "./change-member-role.ts";
import { asMember } from "../../../test/auth.ts";

const { users, tenants, memberships } = fixtures;

useDatabase();

describe("change-member-role use-case", () => {
  it.effect("owner can promote a member to admin", () =>
    Effect.gen(function* () {
      const updated = yield* Effect.provide(
        changeMemberRole(users.carol.id, "admin"),
        asMember(memberships.aliceOwnsAcme),
      );

      assert.strictEqual(updated.role, "admin");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("admin is forbidden to change roles", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          changeMemberRole(users.carol.id, "admin"),
          asMember(memberships.bobAdminAtAcme),
        ),
      );

      assert.instanceOf(error, NotPermitted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("changing a role of a non-member is rejected", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          changeMemberRole(users.dave.id, "admin"),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, MembershipNotFound);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("the last owner cannot demote themselves", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          changeMemberRole(users.alice.id, "member"),
          asMember(memberships.aliceOwnsAcme),
        ),
      );

      assert.instanceOf(error, TenantMustKeepAnOwner);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an owner can be demoted when another owner remains", () =>
    Effect.gen(function* () {
      yield* addMember({ tenantId: tenants.acme.id, userId: users.dave.id, role: "owner" });

      const updated = yield* Effect.provide(
        changeMemberRole(users.alice.id, "member"),
        asMember(memberships.aliceOwnsAcme),
      );

      assert.strictEqual(updated.role, "member");
    }).pipe(Effect.provide(DbLive)),
  );
});
