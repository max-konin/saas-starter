import { AuthContext, type AuthContextData } from "@repo/contracts/auth/AuthContext";
import { Layer } from "effect";

/**
 * The request context a use-case runs under, built from a membership fixture —
 * what the auth middleware would have loaded, without a server in the way.
 */
export const asMember = (membership: AuthContextData["membership"]) =>
  Layer.succeed(AuthContext, {
    user: { id: membership.userId },
    tenant: { id: membership.tenantId },
    membership,
  });
