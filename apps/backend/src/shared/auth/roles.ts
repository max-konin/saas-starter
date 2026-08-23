export const roles = ["owner", "admin", "member"] as const;

export type Role = (typeof roles)[number];

const roleRank = { member: 0, admin: 1, owner: 2 } as const satisfies Record<Role, number>;

export const hasMinRole = (role: Role, minRole: Role): boolean =>
  roleRank[role] >= roleRank[minRole];
