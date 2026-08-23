import { ApiClient } from "@repo/api-client/ApiClient";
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
 * Authorization is not repeated here — the API enforces it, and every failure
 * comes back as a tagged contract error that `runBackend` turns into something
 * the router understands.
 */

const TenantScope = Schema.Struct({ tenantId: Schema.FiniteFromString });

const MemberInput = Schema.Struct({
  tenantId: Schema.FiniteFromString,
  userId: Schema.Int,
});

const MemberRoleInput = Schema.Struct({
  tenantId: Schema.FiniteFromString,
  userId: Schema.Int,
  role: Role,
});

const AddMemberInput = Schema.Struct({
  tenantId: Schema.FiniteFromString,
  userId: Schema.Int,
  role: Schema.optional(Role),
});

export const listTenants = createServerFn({ method: "GET" }).handler(() =>
  runBackend(
    Effect.gen(function* () {
      const client = yield* ApiClient;

      return yield* client.tenants.list();
    }),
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
      data.tenantId,
    );

    // The console needs its own membership to evaluate the policies. It knows
    // which user it is acting as, and the role is already in the list — so no
    // extra round trip and no `/me` endpoint for now.
    const identity = resolveIdentity();
    const self = members.find((member) => member.userId === identity.userId);

    return {
      members,
      viewer: self && { userId: self.userId, role: self.role },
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
      data.tenantId,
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
      data.tenantId,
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
      data.tenantId,
    ),
  );
