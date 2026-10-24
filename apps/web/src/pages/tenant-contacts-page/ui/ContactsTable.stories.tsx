import type { Contact } from "@repo/contracts/contacts/models";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ContactsTable } from "./ContactsTable";

const createdAt = new Date("2026-01-01T00:00:00Z");

const contacts: ReadonlyArray<Contact> = [
  {
    id: 901,
    email: "ada@lovelace.dev",
    firstName: "Ada",
    lastName: "Lovelace",
    company: "Analytical Engines",
    createdAt,
  },
  {
    id: 902,
    email: "grace@hopper.dev",
    firstName: "Grace",
    lastName: "Hopper",
    company: null,
    createdAt,
  },
];

const meta = {
  title: "Contacts/ContactsTable",
  component: ContactsTable,
  args: {
    contacts,
    viewer: { userId: 901, role: "owner" },
    pending: false,
    onRemove: () => {},
    onOpenNotes: () => {},
  },
} satisfies Meta<typeof ContactsTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Admin: Story = {};

/** What a member sees: the same rows, without an offer to delete them. */
export const Member: Story = {
  args: { viewer: { userId: 903, role: "member" } },
};

/** A write is in flight — the table holds still until it lands. */
export const Pending: Story = {
  args: { pending: true },
};

export const Empty: Story = {
  args: { contacts: [] },
};
