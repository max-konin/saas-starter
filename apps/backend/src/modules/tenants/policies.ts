import type { AuthContextData } from "../../shared/auth/AuthContext.ts";
import { hasMinRole, type Role } from "../../shared/auth/roles.ts";

export const TenantsPolicy = {
  canDelete: (ctx: AuthContextData) => hasMinRole(ctx.membership.role, "owner"),

  // granting an elevated role requires the owner; plain members can be added by admins
  canAddMember: (role: Role) => (ctx: AuthContextData) =>
    role === "member"
      ? hasMinRole(ctx.membership.role, "admin")
      : hasMinRole(ctx.membership.role, "owner"),

  canChangeRole: (ctx: AuthContextData) => hasMinRole(ctx.membership.role, "owner"),

  // you can always remove yourself; removing others requires the admin role
  // and a target whose role is not above your own
  canRemoveMember: (targetUserId: number, targetRole: Role) => (ctx: AuthContextData) =>
    targetUserId === ctx.user.id ||
    (hasMinRole(ctx.membership.role, "admin") && hasMinRole(ctx.membership.role, targetRole)),
} as const;
