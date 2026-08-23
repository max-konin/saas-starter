import { Alert, Card, Heading } from "@chakra-ui/react";
import type { Role } from "@repo/policies/roles";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { addMember, changeMemberRole, removeMember } from "../../modules/tenants/functions";
import { AddMemberForm } from "./ui/AddMemberForm";
import { MembersTable } from "./ui/MembersTable";

// The page cannot import `Route` from the route file — that file imports this
// one. `getRouteApi` reads the same route by id, with the same types.
const route = getRouteApi("/tenants/$tenantId");

export function MembersPage() {
  const { tenantId } = route.useParams();
  const { members, viewer } = route.useLoaderData();
  const router = useRouter();
  const [error, setError] = useState<string>();

  // useServerFn wires router-level throws (redirect / notFound) back into the
  // router instead of leaving them as rejected promises.
  const runAdd = useServerFn(addMember);
  const runChangeRole = useServerFn(changeMemberRole);
  const runRemove = useServerFn(removeMember);

  const run = async (action: () => Promise<unknown>) => {
    setError(undefined);

    try {
      await action();
      // The write is persisted; re-run the loaders before continuing so the
      // table reflects the stored state rather than local guesswork.
      await router.invalidate({ sync: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The change could not be saved.");
    }
  };

  const ownerCount = members.filter((member) => member.role === "owner").length;

  const handleChangeRole = (userId: number, role: Role) =>
    run(() => runChangeRole({ data: { tenantId, userId, role } }));
  const handleRemove = (userId: number) => run(() => runRemove({ data: { tenantId, userId } }));
  const handleAdd = (userId: number, role: Role) =>
    run(() => runAdd({ data: { tenantId, userId, role } }));

  return (
    <>
      <PageHeader
        eyebrow="Tenant"
        title="Members"
        description="Roles are enforced by the API. The controls below are disabled by the same rules, so nothing is offered that would be refused."
      />

      {error ? (
        <Alert.Root status="error" mt="6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>The change was not saved</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      ) : null}

      {viewer ? null : (
        <Alert.Root status="info" mt="6">
          <Alert.Indicator />
          <Alert.Description>
            You are not a member of this tenant, so every action is read-only.
          </Alert.Description>
        </Alert.Root>
      )}

      <Card.Root mt="6">
        <Card.Body>
          <MembersTable
            members={members}
            viewer={viewer}
            ownerCount={ownerCount}
            onChangeRole={handleChangeRole}
            onRemove={handleRemove}
          />
        </Card.Body>
      </Card.Root>

      <Card.Root mt="6">
        <Card.Header>
          <Heading as="h2" size="sm" textTransform="uppercase" letterSpacing="wide">
            Add a member
          </Heading>
        </Card.Header>
        <Card.Body>
          <AddMemberForm viewer={viewer} onSubmit={handleAdd} />
        </Card.Body>
      </Card.Root>
    </>
  );
}
