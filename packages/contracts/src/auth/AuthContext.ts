import { Context } from "effect";
import type { Role } from "@repo/policies/roles";

/**
 * Everything an authenticated request carries. Declared in the contract rather
 * than in the server because the API's middleware is part of what the API
 * promises: an endpoint under `AuthMiddleware` never runs without this.
 */
export interface AuthContextData {
  readonly user: { readonly id: number };
  readonly tenant: { readonly id: number };
  readonly membership: {
    readonly role: Role;
    readonly userId: number;
    readonly tenantId: number;
  };
}

export class AuthContext extends Context.Service<AuthContext, AuthContextData>()(
  "app/AuthContext",
) {}
