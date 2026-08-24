import type { Meta, StoryObj } from "@storybook/react-vite";
import { ContactsPagination } from "./ContactsPagination";

const meta = {
  title: "Contacts/ContactsPagination",
  component: ContactsPagination,
  args: {
    tenantId: "901",
    page: 2,
    pageSize: 25,
    total: 62,
  },
} satisfies Meta<typeof ContactsPagination>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Middle: Story = {};

export const FirstPage: Story = {
  args: { page: 1 },
};

export const LastPage: Story = {
  args: { page: 3 },
};

/** One page holds everything, so there is nothing to navigate: it renders nothing. */
export const SinglePage: Story = {
  args: { page: 1, total: 12 },
};
