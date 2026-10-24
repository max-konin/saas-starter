import { Button, Field, HStack, Stack, Textarea } from "@chakra-ui/react";
import { ContactNoteInput } from "@repo/contracts/contacts/inputs";
import { useForm } from "@tanstack/react-form";
import { validator } from "../../../shared/validator";

export type NoteFormProps = {
  readonly label: string;
  readonly defaultBody?: string;
  readonly submitLabel: string;
  /** A write is in flight: the form holds still until it lands. */
  readonly pending: boolean;
  /** Resolves with whether the write was saved. */
  readonly onSubmit: (body: string) => Promise<boolean>;
  readonly onCancel?: () => void;
};

/** Writes a new note or rewrites one, against the contract's own body rule. */
export function NoteForm({
  label,
  defaultBody = "",
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: NoteFormProps) {
  const form = useForm({
    defaultValues: { body: defaultBody },
    validators: { onSubmit: validator(ContactNoteInput) },
    // the reset waits for the write: a refused note keeps what was typed
    onSubmit: ({ value }) =>
      onSubmit(value.body).then((saved) => {
        if (saved) {
          form.reset();
        }
      }),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void form.handleSubmit();
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="2">
        <form.Field name="body">
          {(field) => (
            <Field.Root invalid={field.state.meta.errors.length > 0}>
              <Field.Label>{label}</Field.Label>
              <Textarea
                value={field.state.value}
                rows={3}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>Write something, up to 2000 characters.</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <HStack justify="end">
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" size="sm" colorPalette="brand" loading={pending}>
            {submitLabel}
          </Button>
        </HStack>
      </Stack>
    </form>
  );
}
