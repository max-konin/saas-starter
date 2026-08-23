import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../test/fixtures.ts";
import { MembershipLookupLive } from "../membership-lookup.ts";
import { CreateTenantInput } from "../models/Tenant.ts";
import { listTenants } from "../models/queries.ts";
import { TenantsRoutes } from "./routes.ts";

const { users, tenants } = fixtures;

const encodeCreateTenantInput = Schema.encodeSync(Schema.fromJsonString(CreateTenantInput));

const authHeaders = (user: { id: number }, tenant: { id: number }) => ({
  "x-user-id": String(user.id),
  "x-tenant-id": String(tenant.id),
});

useDatabase();

describe("tenants module", () => {
  const { handler, dispose } = HttpRouter.toWebHandler(
    Layer.mergeAll(TenantsRoutes, MembershipLookupLive).pipe(Layer.provideMerge(DbLive)),
    { disableLogger: true },
  );

  afterAll(() => dispose());

  const request = (input: string, init?: RequestInit) =>
    Effect.promise(() => handler(new Request(input, init)));

  it.effect("GET /tenants responds with the fixture tenants", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants");
      const body = yield* Effect.promise(() => response.json() as Promise<Array<{ slug: string }>>);

      assert.strictEqual(response.status, 200);
      assert.sameMembers(
        body.map((tenant) => tenant.slug),
        [tenants.acme.slug, tenants.globex.slug],
      );
    }),
  );

  it.effect("POST /tenants creates a tenant", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: encodeCreateTenantInput({ name: "New Co", slug: "new-co" }),
      });
      const body = yield* Effect.promise(() => response.json() as Promise<{ slug: string }>);

      assert.strictEqual(response.status, 201);
      assert.strictEqual(body.slug, "new-co");
    }),
  );

  it.effect("POST /tenants with invalid body responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: `{"name":""}`,
      });

      assert.strictEqual(response.status, 400);
    }),
  );

  it.effect("DELETE /tenants without auth headers responds with 401", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", { method: "DELETE" });

      assert.strictEqual(response.status, 401);
    }),
  );

  it.effect("DELETE /tenants as a non-member responds with 403", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "DELETE",
        headers: authHeaders(users.dave, tenants.acme),
      });

      assert.strictEqual(response.status, 403);
    }),
  );

  it.effect("DELETE /tenants as a member responds with 403 (policy)", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "DELETE",
        headers: authHeaders(users.carol, tenants.acme),
      });

      assert.strictEqual(response.status, 403);
    }),
  );

  it.effect("DELETE /tenants as the owner deletes the current tenant", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "DELETE",
        headers: authHeaders(users.alice, tenants.acme),
      });

      assert.strictEqual(response.status, 204);

      const rows = yield* listTenants.pipe(Effect.provide(DbLive));

      assert.isFalse(rows.some((t) => t.id === tenants.acme.id));
    }),
  );

  it.effect("GET /members lists the current tenant members", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/members", {
        headers: authHeaders(users.carol, tenants.acme),
      });
      const body = yield* Effect.promise(
        () => response.json() as Promise<Array<{ userId: number }>>,
      );

      assert.strictEqual(response.status, 200);
      assert.sameMembers(
        body.map((member) => member.userId),
        [users.alice.id, users.bob.id, users.carol.id],
      );
    }),
  );

  it.effect("POST /members as admin adds a member, duplicate responds with 409", () =>
    Effect.gen(function* () {
      const headers = {
        ...authHeaders(users.bob, tenants.acme),
        "content-type": "application/json",
      };

      const created = yield* request("http://localhost/members", {
        method: "POST",
        headers,
        body: `{"userId":${users.dave.id}}`,
      });

      assert.strictEqual(created.status, 201);

      const duplicate = yield* request("http://localhost/members", {
        method: "POST",
        headers,
        body: `{"userId":${users.dave.id}}`,
      });

      assert.strictEqual(duplicate.status, 409);
    }),
  );

  it.effect("PATCH /members/:userId as owner changes the role", () =>
    Effect.gen(function* () {
      const response = yield* request(`http://localhost/members/${users.carol.id}`, {
        method: "PATCH",
        headers: {
          ...authHeaders(users.alice, tenants.acme),
          "content-type": "application/json",
        },
        body: `{"role":"admin"}`,
      });
      const body = yield* Effect.promise(() => response.json() as Promise<{ role: string }>);

      assert.strictEqual(response.status, 200);
      assert.strictEqual(body.role, "admin");
    }),
  );

  it.effect("DELETE /members/:userId removes a member, missing one responds with 404", () =>
    Effect.gen(function* () {
      const headers = authHeaders(users.bob, tenants.acme);

      const removed = yield* request(`http://localhost/members/${users.carol.id}`, {
        method: "DELETE",
        headers,
      });

      assert.strictEqual(removed.status, 204);

      const missing = yield* request(`http://localhost/members/${users.carol.id}`, {
        method: "DELETE",
        headers,
      });

      assert.strictEqual(missing.status, 404);
    }),
  );
});
