import { assert, describe, it, afterAll } from "@effect/vitest";
import { CreateTenantInput } from "@repo/contracts/tenants/inputs";
import { Effect, Schema } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { makeWebHandler } from "../../../test/http.ts";
import { findMembership, listTenantsFor } from "../models/queries.ts";

const { users, tenants } = fixtures;

const encodeCreateTenantInput = Schema.encodeSync(Schema.fromJsonString(CreateTenantInput));

const identityHeaders = (user: { id: number }) => ({
  "x-user-id": String(user.id),
});

const authHeaders = (user: { id: number }, tenant: { id: number }) => ({
  "x-user-id": String(user.id),
  "x-tenant-id": String(tenant.id),
});

useDatabase();

describe("tenants module", () => {
  const { handler, dispose } = makeWebHandler();

  afterAll(() => dispose());

  const request = (input: string, init?: RequestInit) =>
    Effect.promise(() => handler(new Request(input, init)));

  it.effect("GET /tenants without identity responds with 401", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants");

      assert.strictEqual(response.status, 401);
    }),
  );

  it.effect("GET /tenants returns only the caller's tenants", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        headers: identityHeaders(users.alice),
      });
      const body = yield* Effect.promise(() => response.json() as Promise<Array<{ slug: string }>>);

      assert.strictEqual(response.status, 200);
      assert.sameMembers(
        body.map((tenant) => tenant.slug),
        [tenants.acme.slug],
      );
    }),
  );

  it.effect("POST /tenants creates a tenant with the caller as its owner", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "POST",
        headers: { ...identityHeaders(users.dave), "content-type": "application/json" },
        body: encodeCreateTenantInput({ name: "New Co", slug: "new-co" }),
      });
      const body = yield* Effect.promise(
        () => response.json() as Promise<{ id: number; slug: string }>,
      );

      assert.strictEqual(response.status, 201);
      assert.strictEqual(body.slug, "new-co");

      const membership = yield* findMembership(body.id, users.dave.id).pipe(Effect.provide(DbLive));

      assert.strictEqual(membership._tag, "Some");
      assert.strictEqual(membership._tag === "Some" ? membership.value.role : undefined, "owner");
    }),
  );

  it.effect("POST /tenants with a taken slug responds with 409", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "POST",
        headers: { ...identityHeaders(users.dave), "content-type": "application/json" },
        body: encodeCreateTenantInput({ name: "Copycat", slug: tenants.acme.slug }),
      });

      assert.strictEqual(response.status, 409);
    }),
  );

  it.effect("POST /tenants with invalid body responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/tenants", {
        method: "POST",
        headers: { ...identityHeaders(users.dave), "content-type": "application/json" },
        body: `{"name":"","slug":"Bad Slug"}`,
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

  it.effect("a member of one tenant cannot act inside another", () =>
    Effect.gen(function* () {
      // Eve owns globex, but names acme as her tenant: the membership lookup
      // refuses her before any handler runs
      const listed = yield* request("http://localhost/members", {
        headers: authHeaders(users.eve, tenants.acme),
      });
      const deleted = yield* request("http://localhost/tenants", {
        method: "DELETE",
        headers: authHeaders(users.eve, tenants.acme),
      });
      const removed = yield* request(`http://localhost/members/${users.carol.id}`, {
        method: "DELETE",
        headers: authHeaders(users.eve, tenants.acme),
      });

      assert.strictEqual(listed.status, 403);
      assert.strictEqual(deleted.status, 403);
      assert.strictEqual(removed.status, 403);

      const carol = yield* findMembership(tenants.acme.id, users.carol.id).pipe(
        Effect.provide(DbLive),
      );

      assert.strictEqual(carol._tag, "Some");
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

      const rows = yield* listTenantsFor(users.alice.id).pipe(Effect.provide(DbLive));

      assert.isFalse(rows.some((tenant) => tenant.id === tenants.acme.id));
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

  it.effect("demoting the last owner responds with 409, not 403", () =>
    Effect.gen(function* () {
      const response = yield* request(`http://localhost/members/${users.alice.id}`, {
        method: "PATCH",
        headers: {
          ...authHeaders(users.alice, tenants.acme),
          "content-type": "application/json",
        },
        body: `{"role":"member"}`,
      });

      assert.strictEqual(response.status, 409);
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
