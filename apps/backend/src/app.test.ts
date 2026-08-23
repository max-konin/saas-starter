import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { makeWebHandler } from "./test/http.ts";

describe("app assembly", () => {
  const { handler, dispose } = makeWebHandler();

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
