import { Button, EmptyState, Stack } from "@chakra-ui/react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";

export function RouteError({ error }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <EmptyState.Root>
      <EmptyState.Content>
        <EmptyState.Title>Something went wrong</EmptyState.Title>
        <EmptyState.Description>
          {error instanceof Error ? error.message : String(error)}
        </EmptyState.Description>
        <Stack pt="2">
          {/* reset() only clears the boundary; invalidate() re-runs the loader */}
          <Button variant="outline" onClick={() => router.invalidate()}>
            Try again
          </Button>
        </Stack>
      </EmptyState.Content>
    </EmptyState.Root>
  );
}
