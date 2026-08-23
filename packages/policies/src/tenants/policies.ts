import { hasMinRole, type Actor, type Identity, type Role } from "../roles.ts";

export const TenantsPolicy = {
  // Trivially true today, but stated so the rule has an address: every endpoint
  // has a predicate, and when "who may create tenants" gets a real answer
  // (a plan, a quota, an allow-list) it lands here, not in a handler.
  canCreate: (_identity: Identity) => true,

  // Any member may read the roster — membership itself is the permission.
  canListMembers: (_actor: Actor) => true,

  canDelete: (actor: Actor) => hasMinRole(actor.role, "owner"),

  // granting an elevated role requires the owner; plain members can be added by admins
  canAddMember: (role: Role) => (actor: Actor) =>
    role === "member" ? hasMinRole(actor.role, "admin") : hasMinRole(actor.role, "owner"),

  // Deliberately ignores the target: an owner may change anyone's role,
  // including demoting a co-owner. The only guard on that is the invariant
  // below — the tenant must keep an owner.
  canChangeRole: (actor: Actor) => hasMinRole(actor.role, "owner"),

  // you can always remove yourself; removing others requires the admin role
  // and a target whose role is not above your own
  canRemoveMember: (targetUserId: number, targetRole: Role) => (actor: Actor) =>
    targetUserId === actor.userId ||
    (hasMinRole(actor.role, "admin") && hasMinRole(actor.role, targetRole)),

  // The two rules below are invariants, not permissions: they do not ask who
  // you are, but what the tenant would look like afterwards. A tenant without
  // an owner is orphaned, so the last one can be neither demoted nor removed.
  //
  // Both are stated over `ownerCount` rather than over a repository so either
  // side can evaluate them: the API counts owners with a query, the console
  // counts them in the member list it has already rendered.
  keepsAnOwnerAfterRoleChange: (targetRole: Role, nextRole: Role, ownerCount: number) =>
    !(targetRole === "owner" && nextRole !== "owner" && ownerCount <= 1),

  keepsAnOwnerAfterRemoval: (targetRole: Role, ownerCount: number) =>
    !(targetRole === "owner" && ownerCount <= 1),
} as const;
