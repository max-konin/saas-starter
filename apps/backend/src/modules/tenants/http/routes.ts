import { Effect, Layer, Schema } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/unstable/http";
import { AuthContext } from "../../../shared/auth/AuthContext.ts";
import { withAuthContext } from "../../../shared/auth/auth-context-middleware.ts";
import { AddMemberInput, UpdateMemberRoleInput } from "../models/Membership.ts";
import { insertTenant } from "../models/mutations.ts";
import { listMembers, listTenants } from "../models/queries.ts";
import { CreateTenantInput } from "../models/Tenant.ts";
import { addMember } from "../use-cases/add-member.ts";
import { changeMemberRole } from "../use-cases/change-member-role.ts";
import { deleteTenant } from "../use-cases/delete-tenant.ts";
import { removeMember } from "../use-cases/remove-member.ts";

const MemberParams = Schema.Struct({ userId: Schema.FiniteFromString });

const badRequest = () =>
  Effect.succeed(HttpServerResponse.text("Invalid request", { status: 400 }));

const ListRoute = HttpRouter.add(
  "GET",
  "/tenants",
  Effect.gen(function* () {
    const tenants = yield* listTenants;

    return HttpServerResponse.jsonUnsafe(tenants);
  }),
);

const CreateRoute = HttpRouter.add(
  "POST",
  "/tenants",
  Effect.gen(function* () {
    const input = yield* HttpServerRequest.schemaBodyJson(CreateTenantInput);
    const tenant = yield* insertTenant(input);

    return HttpServerResponse.jsonUnsafe(tenant, { status: 201 });
  }).pipe(Effect.catchTag("SchemaError", badRequest)),
);

const DeleteRoute = HttpRouter.add(
  "DELETE",
  "/tenants",
  withAuthContext(
    Effect.gen(function* () {
      yield* deleteTenant;

      return HttpServerResponse.empty({ status: 204 });
    }),
  ),
);

const ListMembersRoute = HttpRouter.add(
  "GET",
  "/members",
  withAuthContext(
    Effect.gen(function* () {
      const { tenant } = yield* AuthContext;
      const members = yield* listMembers(tenant.id);

      return HttpServerResponse.jsonUnsafe(members);
    }),
  ),
);

const AddMemberRoute = HttpRouter.add(
  "POST",
  "/members",
  withAuthContext(
    Effect.gen(function* () {
      const input = yield* HttpServerRequest.schemaBodyJson(AddMemberInput);
      const membership = yield* addMember(input);

      return HttpServerResponse.jsonUnsafe(membership, { status: 201 });
    }),
  ).pipe(
    Effect.catchTags({
      SchemaError: badRequest,
      // constraint violations: duplicate membership or unknown user id
      DbError: () => Effect.succeed(HttpServerResponse.text("Conflict", { status: 409 })),
    }),
  ),
);

const ChangeMemberRoleRoute = HttpRouter.add(
  "PATCH",
  "/members/:userId",
  withAuthContext(
    Effect.gen(function* () {
      const { userId } = yield* HttpRouter.schemaParams(MemberParams);
      const { role } = yield* HttpServerRequest.schemaBodyJson(UpdateMemberRoleInput);
      const membership = yield* changeMemberRole(userId, role);

      return HttpServerResponse.jsonUnsafe(membership);
    }),
  ).pipe(Effect.catchTag("SchemaError", badRequest)),
);

const RemoveMemberRoute = HttpRouter.add(
  "DELETE",
  "/members/:userId",
  withAuthContext(
    Effect.gen(function* () {
      const { userId } = yield* HttpRouter.schemaParams(MemberParams);

      yield* removeMember(userId);

      return HttpServerResponse.empty({ status: 204 });
    }),
  ).pipe(Effect.catchTag("SchemaError", badRequest)),
);

export const TenantsRoutes = Layer.mergeAll(
  ListRoute,
  CreateRoute,
  DeleteRoute,
  ListMembersRoute,
  AddMemberRoute,
  ChangeMemberRoleRoute,
  RemoveMemberRoute,
);
