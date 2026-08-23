import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  HttpApiSchema,
} from "effect/unstable/httpapi";

// Malformed params or payloads are answered as 400 by the framework itself, so
// only the errors a handler raises on purpose are declared below.
import { AuthMiddleware, IdentityMiddleware } from "../auth/middleware.ts";
import {
  AddMemberInput,
  CreateTenantInput,
  MemberParams,
  UpdateMemberRoleInput,
} from "./inputs.ts";
import { Member, Membership, Tenant } from "./models.ts";

/**
 * The caller's own tenant collection: `list` returns the tenants they belong
 * to, `create` makes a new one with the caller as its first owner. Both need an
 * identity but no tenant — the tenant is what they are about, not what they
 * run in.
 */
export const TenantsGroup = HttpApiGroup.make("tenants")
  .add(
    HttpApiEndpoint.get("list", "/tenants", {
      success: Schema.Array(Tenant),
    }),
    HttpApiEndpoint.post("create", "/tenants", {
      payload: CreateTenantInput,
      success: Tenant.pipe(HttpApiSchema.status(201)),
      // 409: the slug is already taken; 403: `canCreate` refused the caller
      error: [HttpApiError.Conflict, HttpApiError.Forbidden],
    }),
  )
  .middleware(IdentityMiddleware);

/**
 * Endpoints scoped to the caller's current tenant. Which tenant that is travels
 * with the request (today: a header the middleware reads), but access is decided
 * by the membership lookup — naming a tenant you do not belong to is a 403, so
 * none of these can be pointed at somebody else's data.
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
      // 409: the change would leave the tenant without an owner
      error: [HttpApiError.NotFound, HttpApiError.Conflict],
    }),
    HttpApiEndpoint.delete("removeMember", "/members/:userId", {
      params: MemberParams,
      success: HttpApiSchema.NoContent,
      // 409: the removal would leave the tenant without an owner
      error: [HttpApiError.NotFound, HttpApiError.Conflict],
    }),
  )
  .middleware(AuthMiddleware);
