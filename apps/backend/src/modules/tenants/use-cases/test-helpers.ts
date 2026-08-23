import { Layer } from "effect";
import { AuthContext } from "../../../shared/auth/AuthContext.ts";
import type { Membership } from "../models/Membership.ts";

export const asMember = (membership: Membership) =>
  Layer.succeed(AuthContext, {
    user: { id: membership.userId },
    tenant: { id: membership.tenantId },
    membership,
  });
