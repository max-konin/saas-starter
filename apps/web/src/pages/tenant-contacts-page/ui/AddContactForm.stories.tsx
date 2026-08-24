import type { Meta, StoryObj } from "@storybook/react-vite";
import { AddContactForm } from "./AddContactForm";

const meta = {
  title: "Contacts/AddContactForm",
  component: AddContactForm,
  args: {
    pending: false,
    onSubmit: () => Promise.resolve(true),
  },
} satisfies Meta<typeof AddContactForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

/** The write is in flight: the button reports it and the form waits. */
export const Pending: Story = {
  args: { pending: true },
};

/** A refused write keeps what was typed — the form only resets on a save. */
export const Refused: Story = {
  args: { onSubmit: () => Promise.resolve(false) },
};
