import { Context } from "effect";

/**
 * Who is calling, before any tenant is involved. Endpoints that act on the
 * caller's own resources across tenants — listing their tenants, creating a new
 * one — need this and nothing more; endpoints inside a tenant use `AuthContext`.
 */
export interface IdentityData {
  readonly userId: number;
}

export class Identity extends Context.Service<Identity, IdentityData>()("app/Identity") {}
