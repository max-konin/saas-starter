import { Button } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PageHeader } from "./PageHeader";

const meta = {
  title: "Layout/PageHeader",
  component: PageHeader,
  args: { title: "Tenants" },
} satisfies Meta<typeof PageHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {};

export const WithDescription: Story = {
  args: { description: "Every organisation with a workspace on this deployment." },
};

export const WithEyebrowAndAction: Story = {
  args: {
    eyebrow: "Signed in as Console operator",
    description: "Every organisation with a workspace on this deployment.",
    action: <Button colorPalette="brand">New tenant</Button>,
  },
};
