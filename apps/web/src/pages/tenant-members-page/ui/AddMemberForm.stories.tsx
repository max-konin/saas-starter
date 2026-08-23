import type { Meta, StoryObj } from "@storybook/react-vite";
import { AddMemberForm } from "./AddMemberForm";

/**
 * The form follows the same policy the API enforces: granting an elevated role
 * requires an owner, adding a plain member requires an admin. A non-member
 * never sees this form at all — the API refuses the page's loader first.
 */
const meta = {
  title: "Members/AddMemberForm",
  component: AddMemberForm,
  args: { pending: false, onSubmit: () => Promise.resolve(true) },
} satisfies Meta<typeof AddMemberForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AsOwner: Story = {
  args: { viewer: { userId: 901, role: "owner" } },
};

export const AsAdmin: Story = {
  args: { viewer: { userId: 902, role: "admin" } },
};

/** A member may not add anyone — the form says why rather than going quiet. */
export const AsMember: Story = {
  args: { viewer: { userId: 903, role: "member" } },
};

/** A write is in flight: the button shows it and the form holds still. */
export const Saving: Story = {
  args: { viewer: { userId: 901, role: "owner" }, pending: true },
};
