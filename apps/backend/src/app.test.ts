import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
// points DATABASE_URL at this worker's database before the handler is built —
// the assembly includes DbLive, and even a routing test must not reach for the
// development database
import "./test/db.ts";
import { makeWebHandler } from "./test/http.ts";

describe("app assembly", () => {
  const { handler, dispose } = makeWebHandler();

  afterAll(() => dispose());

  const request = (input: string, init?: RequestInit) =>
    Effect.promise(() => handler(new Request(input, init)));

  it.effect("unknown path responds with 404", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/nope");

      assert.strictEqual(response.status, 404);
    }),
  );

  it.effect("the contract is mounted: /tenants answers 401, not 404", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants");

      assert.strictEqual(response.status, 401);
    }),
  );
});
