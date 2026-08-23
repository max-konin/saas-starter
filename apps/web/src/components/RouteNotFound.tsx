import { Button, EmptyState, Stack } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";

export function RouteNotFound() {
  return (
    <EmptyState.Root>
      <EmptyState.Content>
        <EmptyState.Title>Not found</EmptyState.Title>
        <EmptyState.Description>That page does not exist.</EmptyState.Description>
        <Stack pt="2">
          <Button asChild variant="outline">
            <Link to="/">Back home</Link>
          </Button>
        </Stack>
      </EmptyState.Content>
    </EmptyState.Root>
  );
}
