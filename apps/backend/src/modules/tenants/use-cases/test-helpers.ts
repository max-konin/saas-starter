import { AuthContext, type AuthContextData } from "@repo/contracts/auth/AuthContext";
import { Layer } from "effect";

export const asMember = (membership: AuthContextData["membership"]) =>
  Layer.succeed(AuthContext, {
    user: { id: membership.userId },
    tenant: { id: membership.tenantId },
    membership,
  });
