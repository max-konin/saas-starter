import { Table } from "@chakra-ui/react";
import type { Member } from "@repo/contracts/tenants/models";
import type { Role } from "@repo/policies/roles";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemberRow } from "./MemberRow";

const member: Member = {
  userId: 902,
  name: "Bob",
  email: "bob@test.dev",
  role: "admin",
  joinedAt: new Date("2026-01-01T00:00:00Z"),
};

const meta = {
  title: "Members/MemberRow",
  component: MemberRow,
  args: {
    member,
    isSelf: false,
    canChangeRole: true,
    canRemove: true,
    isRoleAllowed: (_role: Role): boolean => true,
    onChangeRole: () => {},
    onRemove: () => {},
  },
  // a row needs its table
  render: (args) => (
    <Table.Root size="md">
      <Table.Body>
        <MemberRow {...args} />
      </Table.Body>
    </Table.Root>
  ),
} satisfies Meta<typeof MemberRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Editable: Story = {};

/** What a member sees: the role is fixed and the row is not theirs to remove. */
export const ReadOnly: Story = {
  args: { canChangeRole: false, canRemove: false },
};

/** Your own row — removing yourself is leaving. */
export const Self: Story = {
  args: { isSelf: true, member: { ...member, name: "Alice", role: "owner" } },
};

/** The last owner: every role but `owner` is closed, and leaving is blocked. */
export const LastOwner: Story = {
  args: {
    member: { ...member, name: "Alice", role: "owner" },
    isSelf: true,
    canRemove: false,
    isRoleAllowed: (role: Role): boolean => role === "owner",
  },
};
