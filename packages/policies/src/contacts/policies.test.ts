import { assert, describe, it } from "vitest";
import type { Actor, Role } from "../roles.ts";
import { ContactNotesPolicy, ContactsPolicy } from "./policies.ts";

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

// written by user 3, a member
const note = { authorId: 3 };

describe("ContactNotesPolicy", () => {
  it("canView and canCreate allow every member", () => {
    for (const role of ["owner", "admin", "member"] as const) {
      assert.isTrue(ContactNotesPolicy.canView(actor(role)));
      assert.isTrue(ContactNotesPolicy.canCreate(actor(role)));
    }
  });

  it("canEdit and canDelete allow the author, whatever their role", () => {
    assert.isTrue(ContactNotesPolicy.canEdit(note)(actor("member", 3)));
    assert.isTrue(ContactNotesPolicy.canDelete(note)(actor("member", 3)));
  });

  it("canEdit and canDelete refuse another member", () => {
    assert.isFalse(ContactNotesPolicy.canEdit(note)(actor("member", 4)));
    assert.isFalse(ContactNotesPolicy.canDelete(note)(actor("member", 4)));
  });

  it("canEdit and canDelete allow an admin or owner on anyone's note", () => {
    for (const role of ["admin", "owner"] as const) {
      assert.isTrue(ContactNotesPolicy.canEdit(note)(actor(role)));
      assert.isTrue(ContactNotesPolicy.canDelete(note)(actor(role)));
    }
  });
});
