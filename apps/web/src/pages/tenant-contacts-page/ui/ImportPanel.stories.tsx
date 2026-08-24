import type { Meta, StoryObj } from "@storybook/react-vite";
import { ImportPanel } from "./ImportPanel";

const createdAt = new Date("2026-01-01T00:00:00Z");

const meta = {
  title: "Contacts/ImportPanel",
  component: ImportPanel,
  args: {
    canImport: true,
    pending: false,
    onStart: () => {},
  },
} satisfies Meta<typeof ImportPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Ready: Story = {};

/** A member: the API would refuse the upload, so it is not offered. */
export const NotAllowed: Story = {
  args: { canImport: false },
};

export const Uploading: Story = {
  args: { pending: true },
};

export const Watching: Story = {
  args: {
    record: {
      id: 1,
      status: "processing",
      totalRows: 500,
      processedRows: 240,
      importedCount: 238,
      errorCount: 2,
      errors: [{ row: 12, email: "not-an-address", reason: "invalid_email" }],
      failureReason: null,
      createdAt,
      startedAt: createdAt,
      finishedAt: null,
    },
  },
};

export const Refused: Story = {
  args: { error: "That file is not a CSV this import can read." },
};
