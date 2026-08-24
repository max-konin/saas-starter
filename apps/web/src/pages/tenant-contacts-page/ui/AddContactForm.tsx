import { Button, Field, HStack, Input } from "@chakra-ui/react";
import { ContactEmail, ContactName, CompanyName } from "@repo/contracts/contacts/inputs";
import { useForm } from "@tanstack/react-form";
import { Schema } from "effect";
import { validator } from "../../../shared/validator";
import type { NewContactValues } from "../useContactMutations";

export type AddContactFormProps = {
  /** A mutation is in flight: the form holds still until it lands. */
  readonly pending: boolean;
  /** Resolves with whether the write was saved. */
  readonly onSubmit: (values: NewContactValues) => Promise<boolean>;
};

// The contract's own field schemas, so the form refuses exactly what the API
// would refuse — the rules are stated once, in the contract.
//
// `company` is the one field that differs in shape rather than in rule: absent
// on the wire, an empty input here. Admitting `""` beside the contract's schema
// says that without restating what a company name may look like.
const AddContactFormValues = Schema.Struct({
  email: ContactEmail,
  firstName: ContactName,
  lastName: ContactName,
  company: Schema.Union([Schema.Literal(""), CompanyName]),
});

const errorText = (errors: ReadonlyArray<unknown>) =>
  errors
    .map((error) =>
      typeof error === "string"
        ? error
        : ((error as { message?: string } | undefined)?.message ?? ""),
    )
    .find((message) => message !== "") ?? "";

export function AddContactForm({ pending, onSubmit }: AddContactFormProps) {
  const form = useForm({
    defaultValues: { email: "", firstName: "", lastName: "", company: "" },
    validators: { onSubmit: validator(AddContactFormValues) },
    // the reset waits for the write: a rejected contact keeps what was typed
    onSubmit: ({ value }) =>
      onSubmit({
        email: value.email,
        firstName: value.firstName,
        lastName: value.lastName,
        company: value.company === "" ? undefined : value.company,
      }).then((saved) => {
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
      <HStack gap="3" align="end" wrap="wrap">
        <form.Field name="firstName">
          {(field) => (
            <Field.Root width="40" invalid={field.state.meta.errors.length > 0}>
              <Field.Label>First name</Field.Label>
              <Input
                value={field.state.value}
                placeholder="Ada"
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>{errorText(field.state.meta.errors)}</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <form.Field name="lastName">
          {(field) => (
            <Field.Root width="40" invalid={field.state.meta.errors.length > 0}>
              <Field.Label>Last name</Field.Label>
              <Input
                value={field.state.value}
                placeholder="Lovelace"
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>{errorText(field.state.meta.errors)}</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <form.Field name="email">
          {(field) => (
            <Field.Root width="64" invalid={field.state.meta.errors.length > 0}>
              <Field.Label>Email</Field.Label>
              <Input
                value={field.state.value}
                type="email"
                placeholder="ada@lovelace.dev"
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>{errorText(field.state.meta.errors)}</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <form.Field name="company">
          {(field) => (
            <Field.Root width="48" invalid={field.state.meta.errors.length > 0}>
              <Field.Label>Company</Field.Label>
              <Input
                value={field.state.value}
                placeholder="optional"
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>{errorText(field.state.meta.errors)}</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <Button type="submit" colorPalette="brand" loading={pending}>
          Add contact
        </Button>
      </HStack>
    </form>
  );
}
