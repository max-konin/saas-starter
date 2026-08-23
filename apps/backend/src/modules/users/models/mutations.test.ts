import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbError, DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { insertUser } from "./mutations.ts";

useDatabase();

describe("user mutations", () => {
  it.effect("insertUser returns the created user with generated fields", () =>
    Effect.gen(function* () {
      const user = yield* insertUser({ email: "frank@test.dev", name: "Frank" });

      assert.strictEqual(user.email, "frank@test.dev");
      assert.strictEqual(user.name, "Frank");
      assert.isNumber(user.id);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertUser fails with DbError on duplicate email", () =>
    Effect.gen(function* () {
      const result = yield* Effect.flip(insertUser({ email: fixtures.users.alice.email }));

      assert.instanceOf(result, DbError);
    }).pipe(Effect.provide(DbLive)),
  );
});
