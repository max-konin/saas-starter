import { DateTime, Option } from "effect";
import type { ContactRow } from "../../modules/contacts/models/Contact.ts";
import type { ContactNoteRow } from "../../modules/contacts/models/ContactNote.ts";
import type { MembershipRow } from "../../modules/tenants/models/Membership.ts";
import type { TenantRow } from "../../modules/tenants/models/Tenant.ts";
import type { UserRow } from "../../modules/users/models/User.ts";

const createdAt = DateTime.toDateUtc(Option.getOrThrow(DateTime.make("2026-01-01T00:00:00Z")));

// Rails-style fixtures: one fixed dataset, used by the tests and by `db:seed`,
// so what you click through in development is what the tests assert against.
// Ids start at 901 so rows inserted by tests (identity restarts at 1) never collide.
export const fixtures = {
  users: {
    alice: { id: 901, email: "alice@test.dev", name: "Alice", createdAt },
    bob: { id: 902, email: "bob@test.dev", name: "Bob", createdAt },
    carol: { id: 903, email: "carol@test.dev", name: "Carol", createdAt },
    dave: { id: 904, email: "dave@test.dev", name: "Dave", createdAt },
    eve: { id: 905, email: "eve@test.dev", name: "Eve", createdAt },
  },
  tenants: {
    acme: { id: 901, name: "Acme Inc", slug: "acme", createdAt },
    globex: { id: 902, name: "Globex", slug: "globex", createdAt },
  },
  memberships: {
    aliceOwnsAcme: { id: 901, tenantId: 901, userId: 901, role: "owner", createdAt },
    bobAdminAtAcme: { id: 902, tenantId: 901, userId: 902, role: "admin", createdAt },
    carolMemberAtAcme: { id: 903, tenantId: 901, userId: 903, role: "member", createdAt },
    eveOwnsGlobex: { id: 904, tenantId: 902, userId: 905, role: "owner", createdAt },
  },
  contacts: {
    // Acme's address book, and one contact at globex that shares an address
    // with an acme one — the uniqueness rule is per tenant, and a fixture is
    // the cheapest way to keep that stated.
    ada: {
      id: 901,
      tenantId: 901,
      email: "ada@lovelace.dev",
      firstName: "Ada",
      lastName: "Lovelace",
      company: "Analytical Engines",
      createdAt,
    },
    grace: {
      id: 902,
      tenantId: 901,
      email: "grace@hopper.dev",
      firstName: "Grace",
      lastName: "Hopper",
      company: null,
      createdAt,
    },
    alan: {
      id: 903,
      tenantId: 901,
      email: "alan@turing.dev",
      firstName: "Alan",
      lastName: "Turing",
      company: "Bletchley Park",
      createdAt,
    },
    adaAtGlobex: {
      id: 904,
      tenantId: 902,
      email: "ada@lovelace.dev",
      firstName: "Ada",
      lastName: "Lovelace",
      company: null,
      createdAt,
    },
  },
  contactNotes: {
    // two authors on one contact: a member's note an admin may still edit, and
    // an admin's note the member may not
    carolOnAda: {
      id: 901,
      tenantId: 901,
      contactId: 901,
      authorId: 903,
      body: "Prefers email over calls.",
      createdAt,
      updatedAt: createdAt,
    },
    bobOnAda: {
      id: 902,
      tenantId: 901,
      contactId: 901,
      authorId: 902,
      body: "Renewal is due in March.",
      createdAt,
      updatedAt: createdAt,
    },
  },
} as const satisfies {
  users: Record<string, UserRow>;
  tenants: Record<string, TenantRow>;
  memberships: Record<string, MembershipRow>;
  contacts: Record<string, ContactRow>;
  contactNotes: Record<string, ContactNoteRow>;
};
