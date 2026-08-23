import { Api } from "@repo/contracts/api";
import { Identity } from "@repo/contracts/auth/Identity";
import { Effect, Layer } from "effect";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { listTenantsFor } from "../models/queries.ts";
import { addMember } from "../use-cases/add-member.ts";
import { changeMemberRole } from "../use-cases/change-member-role.ts";
import { createTenant } from "../use-cases/create-tenant.ts";
import { deleteTenant } from "../use-cases/delete-tenant.ts";
import { listTenantMembers } from "../use-cases/list-members.ts";
import { removeMember } from "../use-cases/remove-member.ts";
import { toContractErrors } from "./errors.ts";

/**
 * Implementations of the endpoints declared in @repo/contracts. Paths, methods,
 * payloads, statuses and error unions all come from the contract — an endpoint
 * that is left unimplemented or answers with the wrong shape fails to compile.
 */
const TenantsHandlers = HttpApiBuilder.group(Api, "tenants", (handlers) =>
  handlers
    .handle("list", () =>
      Effect.gen(function* () {
        const { userId } = yield* Identity;

        return yield* listTenantsFor(userId);
      }).pipe(toContractErrors),
    )
    .handle("create", ({ payload }) => createTenant(payload).pipe(toContractErrors)),
);

const CurrentTenantHandlers = HttpApiBuilder.group(Api, "currentTenant", (handlers) =>
  handlers
    .handle("delete", () => deleteTenant.pipe(toContractErrors))
    .handle("listMembers", () => listTenantMembers.pipe(toContractErrors))
    .handle("addMember", ({ payload }) => addMember(payload).pipe(toContractErrors))
    .handle("changeMemberRole", ({ params, payload }) =>
      changeMemberRole(params.userId, payload.role).pipe(toContractErrors),
    )
    .handle("removeMember", ({ params }) => removeMember(params.userId).pipe(toContractErrors)),
);

export const TenantsApiLive = Layer.mergeAll(TenantsHandlers, CurrentTenantHandlers);
