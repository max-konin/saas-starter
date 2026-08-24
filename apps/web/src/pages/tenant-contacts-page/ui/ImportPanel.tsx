import { Alert, Button, Field, HStack, Input, Stack, Text } from "@chakra-ui/react";
import type { ContactImport } from "@repo/contracts/contacts/models";
import { useState } from "react";
import { ImportStatusCard } from "./ImportStatusCard";

export type ImportPanelProps = {
  /** Whether the viewer's role allows importing — the API enforces the same rule. */
  readonly canImport: boolean;
  /** The upload is in flight (not the import itself, which is watched below). */
  readonly pending: boolean;
  /** The import started in this session, once there is one to watch. */
  readonly record?: ContactImport;
  readonly error?: string;
  readonly onStart: (file: File) => void;
};

export function ImportPanel({ canImport, pending, record, error, onStart }: ImportPanelProps) {
  const [file, setFile] = useState<File | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.item(0) ?? null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (file) {
      onStart(file);
    }
  };

  if (!canImport) {
    // the same rule the API enforces, said out loud rather than leaving a dead
    // control with no explanation
    return (
      <Text fontSize="sm" color="fg.muted">
        Importing a file adds hundreds of contacts at once, so it requires the <b>admin</b> role.
      </Text>
    );
  }

  return (
    <Stack gap="4">
      <form onSubmit={handleSubmit}>
        <HStack gap="3" align="end" wrap="wrap">
          <Field.Root width="80">
            <Field.Label>CSV file</Field.Label>
            <Input type="file" accept=".csv,text/csv" padding="1" onChange={handleFileChange} />
          </Field.Root>

          <Button type="submit" colorPalette="brand" loading={pending} disabled={file === null}>
            Import contacts
          </Button>
        </HStack>
      </form>

      <Text fontSize="xs" color="fg.muted">
        Columns: <code>email</code>, <code>firstName</code>, <code>lastName</code>, and an optional{" "}
        <code>company</code>. The file is queued and imported in the background, so this page can be
        left at any point — the result is kept.
      </Text>

      {error ? (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>The file was not accepted</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      ) : null}

      {record ? <ImportStatusCard record={record} /> : null}
    </Stack>
  );
}
