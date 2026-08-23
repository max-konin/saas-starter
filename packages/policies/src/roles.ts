export const roles = ["owner", "admin", "member"] as const;

export type Role = (typeof roles)[number];

const roleRank = { member: 0, admin: 1, owner: 2 } as const satisfies Record<Role, number>;

export const hasMinRole = (role: Role, minRole: Role): boolean =>
  roleRank[role] >= roleRank[minRole];

/**
 * The membership a caller acts under, narrowed to what authorization decisions
 * actually read. Both the API handler and the UI can produce this.
 */
export type Actor = {
  readonly userId: number;
  readonly role: Role;
};

/** A caller before any tenant is involved — all that identity-level rules see. */
export type Identity = {
  readonly userId: number;
};
