import { assert, describe, it } from "@effect/vitest";
import type { AuthContextData } from "../../shared/auth/AuthContext.ts";
import type { Role } from "../../shared/auth/roles.ts";
import { TenantsPolicy } from "./policies.ts";

const ctx = (role: Role, userId = 1): AuthContextData => ({
  user: { id: userId },
  tenant: { id: 10 },
  membership: { role, userId, tenantId: 10 },
});

describe("TenantsPolicy", () => {
  it("canDelete allows only the owner", () => {
    assert.isTrue(TenantsPolicy.canDelete(ctx("owner")));
    assert.isFalse(TenantsPolicy.canDelete(ctx("admin")));
    assert.isFalse(TenantsPolicy.canDelete(ctx("member")));
  });

  it("canAddMember with the member role requires admin", () => {
    assert.isTrue(TenantsPolicy.canAddMember("member")(ctx("owner")));
    assert.isTrue(TenantsPolicy.canAddMember("member")(ctx("admin")));
    assert.isFalse(TenantsPolicy.canAddMember("member")(ctx("member")));
  });

  it("canAddMember with an elevated role requires owner", () => {
    assert.isTrue(TenantsPolicy.canAddMember("admin")(ctx("owner")));
    assert.isFalse(TenantsPolicy.canAddMember("admin")(ctx("admin")));
    assert.isTrue(TenantsPolicy.canAddMember("owner")(ctx("owner")));
    assert.isFalse(TenantsPolicy.canAddMember("owner")(ctx("admin")));
  });

  it("canChangeRole allows only the owner", () => {
    assert.isTrue(TenantsPolicy.canChangeRole(ctx("owner")));
    assert.isFalse(TenantsPolicy.canChangeRole(ctx("admin")));
    assert.isFalse(TenantsPolicy.canChangeRole(ctx("member")));
  });

  it("canRemoveMember allows any role to remove themselves", () => {
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "member")(ctx("member", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "admin")(ctx("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "owner")(ctx("owner", 1)));
  });

  it("canRemoveMember requires admin to remove others", () => {
    const otherUserId = 2;

    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "member")(ctx("owner", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "member")(ctx("admin", 1)));
    assert.isFalse(TenantsPolicy.canRemoveMember(otherUserId, "member")(ctx("member", 1)));
  });

  it("canRemoveMember forbids removing a target with a higher role", () => {
    const otherUserId = 2;

    assert.isFalse(TenantsPolicy.canRemoveMember(otherUserId, "owner")(ctx("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "admin")(ctx("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "owner")(ctx("owner", 1)));
  });
});
