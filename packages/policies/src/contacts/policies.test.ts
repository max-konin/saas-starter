import { assert, describe, it } from "vitest";
import type { Actor, Role } from "../roles.ts";
import { ContactsPolicy } from "./policies.ts";

const actor = (role: Role, userId = 1): Actor => ({ userId, role });

describe("ContactsPolicy", () => {
  it("canView and canCreate allow every member", () => {
    for (const role of ["owner", "admin", "member"] as const) {
      assert.isTrue(ContactsPolicy.canView(actor(role)));
      assert.isTrue(ContactsPolicy.canCreate(actor(role)));
    }
  });

  it("canDelete requires admin", () => {
    assert.isTrue(ContactsPolicy.canDelete(actor("owner")));
    assert.isTrue(ContactsPolicy.canDelete(actor("admin")));
    assert.isFalse(ContactsPolicy.canDelete(actor("member")));
  });

  it("canImport requires admin", () => {
    assert.isTrue(ContactsPolicy.canImport(actor("owner")));
    assert.isTrue(ContactsPolicy.canImport(actor("admin")));
    assert.isFalse(ContactsPolicy.canImport(actor("member")));
  });
});
