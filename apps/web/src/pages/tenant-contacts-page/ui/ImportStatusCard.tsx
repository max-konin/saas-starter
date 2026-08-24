import { Badge, Progress, Stack, Table, Text } from "@chakra-ui/react";
import type { ContactImport, ImportRowError, ImportStatus } from "@repo/contracts/contacts/models";

export type ImportStatusCardProps = {
  readonly record: ContactImport;
};

const tone: Record<ImportStatus, string> = {
  pending: "gray",
  processing: "blue",
  completed: "green",
  failed: "red",
};

const explanation: Record<ImportStatus, string> = {
  pending: "Queued. A worker will pick it up shortly.",
  processing: "Being imported now.",
  completed: "Finished.",
  failed: "The file could not be imported.",
};

const reasons: Record<ImportRowError["reason"], string> = {
  invalid_email: "not a valid email address",
  missing_field: "a required field is missing",
  duplicate: "already in this tenant's contacts",
  bad_row: "the row could not be read",
};

export function ImportStatusCard({ record }: ImportStatusCardProps) {
  const total = record.totalRows;
  // Until the worker has read the file, there is no total and therefore no
  // fraction to show — an indeterminate bar is the honest answer.
  const percent = total === null || total === 0 ? null : (record.processedRows / total) * 100;

  return (
    <Stack gap="4">
      <Stack direction="row" align="center" gap="3">
        <Badge colorPalette={tone[record.status]}>{record.status}</Badge>
        <Text fontSize="sm" color="fg.muted">
          {explanation[record.status]}
        </Text>
      </Stack>

      <Progress.Root
        value={percent}
        colorPalette={record.status === "failed" ? "red" : "brand"}
        size="sm"
      >
        <Progress.Track>
          <Progress.Range />
        </Progress.Track>
      </Progress.Root>

      <Text fontSize="sm" color="fg.muted">
        {total === null
          ? "Reading the file…"
          : `${record.processedRows} of ${total} rows — ${record.importedCount} imported, ${record.errorCount} skipped`}
      </Text>

      {record.failureReason === null ? null : (
        <Text fontSize="sm" color="fg.error">
          {record.failureReason}
        </Text>
      )}

      {record.errors.length === 0 ? null : (
        <Table.Root size="sm" aria-label="Skipped rows">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>Row</Table.ColumnHeader>
              <Table.ColumnHeader>Email</Table.ColumnHeader>
              <Table.ColumnHeader>Why it was skipped</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {record.errors.map((error) => (
              <Table.Row key={`${error.row}-${error.reason}`}>
                <Table.Cell fontFamily="mono">{error.row}</Table.Cell>
                <Table.Cell fontFamily="mono">{error.email ?? "—"}</Table.Cell>
                <Table.Cell color="fg.muted">{reasons[error.reason]}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}

      {record.errorCount > record.errors.length ? (
        <Text fontSize="xs" color="fg.muted">
          {record.errorCount - record.errors.length} further skipped rows are counted but not
          listed.
        </Text>
      ) : null}
    </Stack>
  );
}
