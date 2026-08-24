import type { ContactImport } from "@repo/contracts/contacts/models";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ImportStatusCard } from "./ImportStatusCard";

const createdAt = new Date("2026-01-01T00:00:00Z");

const record: ContactImport = {
  id: 1,
  status: "processing",
  totalRows: 500,
  processedRows: 175,
  importedCount: 170,
  errorCount: 5,
  errors: [
    { row: 12, email: "not-an-address", reason: "invalid_email" },
    { row: 34, email: "grace@hopper.dev", reason: "duplicate" },
    { row: 51, email: null, reason: "missing_field" },
  ],
  failureReason: null,
  createdAt,
  startedAt: createdAt,
  finishedAt: null,
};

const meta = {
  title: "Contacts/ImportStatusCard",
  component: ImportStatusCard,
  args: { record },
} satisfies Meta<typeof ImportStatusCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Queued: the worker has not read the file, so there is no fraction to show. */
export const Pending: Story = {
  args: {
    record: {
      ...record,
      status: "pending",
      totalRows: null,
      processedRows: 0,
      importedCount: 0,
      errorCount: 0,
      errors: [],
      startedAt: null,
    },
  },
};

export const Processing: Story = {};

export const Completed: Story = {
  args: {
    record: {
      ...record,
      status: "completed",
      processedRows: 500,
      importedCount: 495,
      finishedAt: createdAt,
    },
  },
};

/** The import as a whole failed, as opposed to individual rows. */
export const Failed: Story = {
  args: {
    record: {
      ...record,
      status: "failed",
      failureReason: "a database error interrupted the import",
      finishedAt: createdAt,
    },
  },
};

/** More rows were skipped than are kept in full — the rest are counted. */
export const ManyErrors: Story = {
  args: {
    record: { ...record, status: "completed", processedRows: 500, errorCount: 214 },
  },
};
