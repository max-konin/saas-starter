import { getCookie } from "@tanstack/react-start/server";
import { roles, type Role } from "@repo/policies/roles";

export type Session = {
  readonly operator: string;
  readonly role: Role;
};

const isRole = (value: string | undefined): value is Role => roles.includes(value as Role);

/**
 * Dev stub, mirroring the backend's header-based auth context: until a real
 * identity provider is wired in, the caller is identified by a cookie so the
 * authorization paths can be exercised end to end.
 */
export const resolveSession = (): Session => {
  const role = getCookie("demo_role");

  return {
    operator: process.env.DEMO_OPERATOR_NAME ?? "Console operator",
    role: isRole(role) ? role : "owner",
  };
};
