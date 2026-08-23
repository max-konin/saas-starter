import { ApiClient } from "@repo/api-client/ApiClient";
import { Id, IdFromString } from "@repo/contracts/tenants/inputs";
import { Role } from "@repo/contracts/tenants/models";
import { createServerFn } from "@tanstack/react-start";
import { Effect, Schema } from "effect";
import { resolveIdentity } from "../../shared/auth/identity.server";
import { validator } from "../../shared/validator";
import { runBackend } from "../../shared/backend/run.server";

/**
 * The RPC boundary. Handlers run only on the server; the client build replaces
 * each one with a fetch stub, so importing `*.server.ts` modules is safe here
 * and not in the route files that call these.
 *
 * These are public endpoints, so each validates its own input with the same
 * schemas the contract uses. Authorization is NOT repeated here — it lives in
 * the API, behind the contract, and every refusal comes back as a tagged error
 * that `runBackend` turns into something the router understands. (The README
 * says the same; if the two ever disagree, the README lost.)
 */

const TenantScope = Schema.Struct({ tenantId: IdFromString });

const MemberInput = Schema.Struct({
  tenantId: IdFromString,
  userId: Id,
});

const MemberRoleInput = Schema.Struct({
  tenantId: IdFromString,
  userId: Id,
  role: Role,
});

const AddMemberInput = Schema.Struct({
  tenantId: IdFromString,
  userId: Id,
  role: Schema.optional(Role),
});

export const listTenants = createServerFn({ method: "GET" }).handler(() =>
  runBackend(
    Effect.gen(function* () {
      const client = yield* ApiClient;

      return yield* client.tenants.list();
    }),
    { name: "tenants.list" },
  ),
);

export const getMembers = createServerFn({ method: "GET" })
  .validator(validator(TenantScope))
  .handler(async ({ data }) => {
    const members = await runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.currentTenant.listMembers();
      }),
      { name: "tenants.listMembers", tenantId: data.tenantId },
    );

    // The console needs its own membership to evaluate the policies. It knows
    // which user it is acting as, and the role is already in the list — so no
    // extra round trip and no `/me` endpoint for now. The API answers this
    // request only for members, so the caller must be in its own list; a miss
    // is a data bug, not a state to design UI for.
    const identity = resolveIdentity();
    const self = members.find((member) => member.userId === identity.userId);

    if (!self) {
      throw new Error(`member list for tenant ${data.tenantId} is missing the caller`);
    }

    return {
      members,
      viewer: { userId: self.userId, role: self.role },
    };
  });

export const addMember = createServerFn({ method: "POST" })
  .validator(validator(AddMemberInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.currentTenant.addMember({
          payload: { userId: data.userId, role: data.role },
        });
      }),
      { name: "tenants.addMember", tenantId: data.tenantId },
    ),
  );

export const changeMemberRole = createServerFn({ method: "POST" })
  .validator(validator(MemberRoleInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.currentTenant.changeMemberRole({
          params: { userId: data.userId },
          payload: { role: data.role },
        });
      }),
      { name: "tenants.changeMemberRole", tenantId: data.tenantId },
    ),
  );

export const removeMember = createServerFn({ method: "POST" })
  .validator(validator(MemberInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.currentTenant.removeMember({ params: { userId: data.userId } });
      }),
      { name: "tenants.removeMember", tenantId: data.tenantId },
    ),
  );
