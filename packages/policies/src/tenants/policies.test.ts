import { assert, describe, it } from "vitest";
import type { Actor, Role } from "../roles.ts";
import { TenantsPolicy } from "./policies.ts";

const actor = (role: Role, userId = 1): Actor => ({ userId, role });

describe("TenantsPolicy", () => {
  it("canCreate allows anyone signed in", () => {
    assert.isTrue(TenantsPolicy.canCreate({ userId: 1 }));
  });

  it("canListMembers allows every member", () => {
    for (const role of ["owner", "admin", "member"] as const) {
      assert.isTrue(TenantsPolicy.canListMembers(actor(role)));
    }
  });

  it("canDelete allows only the owner", () => {
    assert.isTrue(TenantsPolicy.canDelete(actor("owner")));
    assert.isFalse(TenantsPolicy.canDelete(actor("admin")));
    assert.isFalse(TenantsPolicy.canDelete(actor("member")));
  });

  it("canAddMember with the member role requires admin", () => {
    assert.isTrue(TenantsPolicy.canAddMember("member")(actor("owner")));
    assert.isTrue(TenantsPolicy.canAddMember("member")(actor("admin")));
    assert.isFalse(TenantsPolicy.canAddMember("member")(actor("member")));
  });

  it("canAddMember with an elevated role requires owner", () => {
    assert.isTrue(TenantsPolicy.canAddMember("admin")(actor("owner")));
    assert.isFalse(TenantsPolicy.canAddMember("admin")(actor("admin")));
    assert.isTrue(TenantsPolicy.canAddMember("owner")(actor("owner")));
    assert.isFalse(TenantsPolicy.canAddMember("owner")(actor("admin")));
  });

  it("canChangeRole allows only the owner", () => {
    assert.isTrue(TenantsPolicy.canChangeRole(actor("owner")));
    assert.isFalse(TenantsPolicy.canChangeRole(actor("admin")));
    assert.isFalse(TenantsPolicy.canChangeRole(actor("member")));
  });

  it("canRemoveMember allows any role to remove themselves", () => {
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "member")(actor("member", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "admin")(actor("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(1, "owner")(actor("owner", 1)));
  });

  it("canRemoveMember requires admin to remove others", () => {
    const otherUserId = 2;

    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "member")(actor("owner", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "member")(actor("admin", 1)));
    assert.isFalse(TenantsPolicy.canRemoveMember(otherUserId, "member")(actor("member", 1)));
  });

  it("canRemoveMember forbids removing a target with a higher role", () => {
    const otherUserId = 2;

    assert.isFalse(TenantsPolicy.canRemoveMember(otherUserId, "owner")(actor("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "admin")(actor("admin", 1)));
    assert.isTrue(TenantsPolicy.canRemoveMember(otherUserId, "owner")(actor("owner", 1)));
  });

  it("keepsAnOwnerAfterRoleChange protects the last owner", () => {
    assert.isFalse(TenantsPolicy.keepsAnOwnerAfterRoleChange("owner", "admin", 1));
    assert.isTrue(TenantsPolicy.keepsAnOwnerAfterRoleChange("owner", "admin", 2));
  });

  it("keepsAnOwnerAfterRoleChange ignores non-owners and owner-to-owner changes", () => {
    assert.isTrue(TenantsPolicy.keepsAnOwnerAfterRoleChange("admin", "member", 1));
    assert.isTrue(TenantsPolicy.keepsAnOwnerAfterRoleChange("owner", "owner", 1));
  });

  it("keepsAnOwnerAfterRemoval protects the last owner", () => {
    assert.isFalse(TenantsPolicy.keepsAnOwnerAfterRemoval("owner", 1));
    assert.isTrue(TenantsPolicy.keepsAnOwnerAfterRemoval("owner", 2));
    assert.isTrue(TenantsPolicy.keepsAnOwnerAfterRemoval("admin", 1));
  });
});
