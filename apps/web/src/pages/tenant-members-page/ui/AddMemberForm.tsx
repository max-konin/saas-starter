import { Button, Field, HStack, Input, NativeSelect, Text } from "@chakra-ui/react";
import type { Actor, Role } from "@repo/policies/roles";
import { roles } from "@repo/policies/roles";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { useForm, useSelector } from "@tanstack/react-form";
import { Schema } from "effect";
import { validator } from "../../../shared/validator";

export type AddMemberFormProps = {
  readonly viewer: Actor;
  /** A mutation is in flight: the form holds still until it lands. */
  readonly pending: boolean;
  /** Resolves with whether the write was saved. */
  readonly onSubmit: (userId: number, role: Role) => Promise<boolean>;
};

// The same schema language as the API contract: the form holds the raw input
// string, the schema is what turns it into a valid user id on submit.
const AddMemberFormValues = Schema.Struct({
  userId: Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0)),
  role: Schema.Literals(roles),
});

// several checks can fail at once (finite, integer, positive) — the first
// message is the one worth showing
const errorText = (errors: ReadonlyArray<unknown>) =>
  errors
    .map((error) =>
      typeof error === "string"
        ? error
        : ((error as { message?: string } | undefined)?.message ?? ""),
    )
    .find((message) => message !== "") ?? "";

export function AddMemberForm({ viewer, pending, onSubmit }: AddMemberFormProps) {
  const form = useForm({
    defaultValues: { userId: "", role: "member" as Role },
    validators: { onChange: validator(AddMemberFormValues) },
    // the reset waits for the write: a failed add keeps what the user typed
    onSubmit: ({ value }) =>
      onSubmit(Number(value.userId), value.role).then((saved) => {
        if (saved) {
          form.reset();
        }
      }),
  });

  const values = useSelector(form.store, (state) => state.values);

  // Granting an elevated role requires an owner, so the button follows the role
  // the form is about to send, not just who is asking.
  const allowed = TenantsPolicy.canAddMember(values.role)(viewer);
  const parsedUserId = Number(values.userId);
  const isValidUserId = Number.isSafeInteger(parsedUserId) && parsedUserId > 0;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void form.handleSubmit();
  };

  return (
    <form onSubmit={handleSubmit}>
      <HStack gap="3" align="end" wrap="wrap">
        <form.Field name="userId">
          {(field) => (
            <Field.Root width="48" invalid={field.state.meta.errors.length > 0}>
              <Field.Label>User id</Field.Label>
              <Input
                value={field.state.value}
                inputMode="numeric"
                placeholder="904"
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              <Field.ErrorText>{errorText(field.state.meta.errors)}</Field.ErrorText>
            </Field.Root>
          )}
        </form.Field>

        <form.Field name="role">
          {(field) => {
            const handleRoleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
              const next = roles.find((candidate) => candidate === event.target.value);

              if (next) {
                field.handleChange(next);
              }
            };

            return (
              <Field.Root width="40">
                <Field.Label>Role</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field value={field.state.value} onChange={handleRoleChange}>
                    {roles.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Field.Root>
            );
          }}
        </form.Field>

        <Button
          type="submit"
          colorPalette="brand"
          loading={pending}
          disabled={!allowed || !isValidUserId}
        >
          Add member
        </Button>
      </HStack>

      <Text fontSize="xs" color="fg.muted" mt="3">
        {allowed ? (
          <>
            There is no user directory endpoint yet, so a member is added by id. The seeded fixtures
            include Dave (904), who belongs to no tenant.
          </>
        ) : (
          // the same rule the API enforces, said out loud instead of leaving a
          // dead button with no explanation
          <>
            Adding someone as <b>{values.role}</b> requires the{" "}
            <b>{values.role === "member" ? "admin" : "owner"}</b> role — you are {viewer.role}.
          </>
        )}
      </Text>
    </form>
  );
}
