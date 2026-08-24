import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { addMember } from "./add-member.ts";
import { asMember } from "../../../test/auth.ts";

const { users, memberships } = fixtures;

useDatabase();

describe("add-member use-case", () => {
  it.effect("admin can add a plain member", () =>
    Effect.gen(function* () {
      const added = yield* Effect.provide(
        addMember({ userId: users.dave.id }),
        asMember(memberships.bobAdminAtAcme),
      );

      assert.strictEqual(added.role, "member");
      assert.strictEqual(added.userId, users.dave.id);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("member is forbidden to add anyone", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          addMember({ userId: users.dave.id }),
          asMember(memberships.carolMemberAtAcme),
        ),
      );

      assert.instanceOf(error, NotPermitted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("admin is forbidden to grant the admin role, owner can", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          addMember({ userId: users.dave.id, role: "admin" }),
          asMember(memberships.bobAdminAtAcme),
        ),
      );

      assert.instanceOf(error, NotPermitted);

      const added = yield* Effect.provide(
        addMember({ userId: users.dave.id, role: "admin" }),
        asMember(memberships.aliceOwnsAcme),
      );

      assert.strictEqual(added.role, "admin");
    }).pipe(Effect.provide(DbLive)),
  );
});
