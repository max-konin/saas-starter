import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { AppRoutes } from "./app.ts";
import { MembershipLookupLive } from "./modules/tenants/membership-lookup.ts";
import { DbLive } from "./shared/db/Db.ts";

describe("app assembly", () => {
  const { handler, dispose } = HttpRouter.toWebHandler(
    Layer.mergeAll(AppRoutes, MembershipLookupLive).pipe(Layer.provideMerge(DbLive)),
    { disableLogger: true },
  );

  afterAll(() => dispose());

  const request = (input: string, init?: RequestInit) =>
    Effect.promise(() => handler(new Request(input, init)));

  it.effect("GET /hello responds with Hello, World!", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/hello");
      const body = yield* Effect.promise(() => response.text());

      assert.strictEqual(response.status, 200);
      assert.strictEqual(body, "Hello, World!");
    }),
  );

  it.effect("unknown path responds with 404", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/nope");

      assert.strictEqual(response.status, 404);
    }),
  );
});
