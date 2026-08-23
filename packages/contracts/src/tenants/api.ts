import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  HttpApiSchema,
} from "effect/unstable/httpapi";

// Malformed params or payloads are answered as 400 by the framework itself, so
// only the errors a handler raises on purpose are declared below.
import { AuthMiddleware } from "../auth/middleware.ts";
import {
  AddMemberInput,
  CreateTenantInput,
  MemberParams,
  UpdateMemberRoleInput,
} from "./inputs.ts";
import { Member, Membership, Tenant } from "./models.ts";

/** The tenant collection. Anonymous. */
export const TenantsGroup = HttpApiGroup.make("tenants").add(
  HttpApiEndpoint.get("list", "/tenants", {
    success: Schema.Array(Tenant),
  }),
  HttpApiEndpoint.post("create", "/tenants", {
    payload: CreateTenantInput,
    success: Tenant.pipe(HttpApiSchema.status(201)),
  }),
);

/**
 * Endpoints scoped to the caller's own tenant: which tenant that is comes from
 * the auth context, never from the path, so none of these can be pointed at
 * somebody else's data by editing a URL.
 */
export const CurrentTenantGroup = HttpApiGroup.make("currentTenant")
  .add(
    HttpApiEndpoint.delete("delete", "/tenants", {
      success: HttpApiSchema.NoContent,
    }),
    HttpApiEndpoint.get("listMembers", "/members", {
      success: Schema.Array(Member),
    }),
    HttpApiEndpoint.post("addMember", "/members", {
      payload: AddMemberInput,
      success: Membership.pipe(HttpApiSchema.status(201)),
      // a duplicate membership or an unknown user id
      error: HttpApiError.Conflict,
    }),
    HttpApiEndpoint.patch("changeMemberRole", "/members/:userId", {
      params: MemberParams,
      payload: UpdateMemberRoleInput,
      success: Membership,
      error: HttpApiError.NotFound,
    }),
    HttpApiEndpoint.delete("removeMember", "/members/:userId", {
      params: MemberParams,
      success: HttpApiSchema.NoContent,
      error: HttpApiError.NotFound,
    }),
  )
  .middleware(AuthMiddleware);
