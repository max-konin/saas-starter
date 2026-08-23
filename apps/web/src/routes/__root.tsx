import { Box, Container, Flex, HStack, Text } from "@chakra-ui/react";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { lazy, Suspense, type ReactNode } from "react";
import { HydrationMarker } from "../components/HydrationMarker";
import { NavLink } from "../components/NavLink";
import { PersonaSwitcher } from "../components/PersonaSwitcher";
import { ColorModeButton } from "../components/ui/color-mode";
import { Provider } from "../components/ui/provider";
import { serverInfoQueryOptions } from "../shared/system/queries";

const RouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((module) => ({
        default: module.TanStackRouterDevtools,
      })),
    )
  : null;

const QueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((module) => ({
        default: module.ReactQueryDevtools,
      })),
    )
  : null;

const appName = import.meta.env.VITE_APP_NAME ?? "SaaS Starter";

/**
 * Every route reaches the query client through the router context, which is
 * declared once, here — see `router.tsx` for where it is created.
 */
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: appName },
      { name: "description", content: "Tenant administration for the SaaS starter." },
    ],
  }),
  // The header needs the acting identity, and the footer reports the runtime.
  loader: ({ context }) => context.queryClient.ensureQueryData(serverInfoQueryOptions()),
  shellComponent: RootShell,
  component: RootComponent,
  // error and notFound components come from the router defaults (router.tsx)
});

/**
 * The document, not the page: `<html>`, `<head>`, the providers, `<Scripts />`.
 * It is a `shellComponent` rather than part of `component` because the router
 * renders it around *everything* — the page, but also the error and notFound
 * components, which would otherwise stream as bare fragments with no document,
 * no Chakra provider and no client bundle.
 */
function RootShell({ children }: { children: ReactNode }) {
  return (
    // the colour-mode script writes a class onto <html> before hydration
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Provider defaultTheme="system">{children}</Provider>

        <HydrationMarker />

        {RouterDevtools ? (
          <Suspense fallback={null}>
            <RouterDevtools position="bottom-right" />
          </Suspense>
        ) : null}
        {QueryDevtools ? (
          <Suspense fallback={null}>
            <QueryDevtools buttonPosition="bottom-left" />
          </Suspense>
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { data } = useSuspenseQuery(serverInfoQueryOptions());
  const { identity, environment, renderedAt } = data;

  return (
    <Flex direction="column" minH="100dvh">
      <Box borderBottomWidth="1px" borderColor="border">
        <Container maxW="4xl" py="4">
          <Flex align="center" justify="space-between" gap="4" wrap="wrap">
            <HStack gap="2.5">
              <Box boxSize="4" rounded="sm" bg="brand.solid" />
              <Text fontWeight="semibold" letterSpacing="tight">
                {appName}
              </Text>
            </HStack>
            <HStack gap="2">
              <NavLink to="/" activeOptions={{ exact: true }}>
                Tenants
              </NavLink>
              <PersonaSwitcher userId={identity.userId} />
              <ColorModeButton />
            </HStack>
          </Flex>
        </Container>
      </Box>

      <Container as="main" maxW="4xl" flex="1" py="10">
        <Outlet />
      </Container>

      <Box borderTopWidth="1px" borderColor="border">
        <Container maxW="4xl" py="4">
          <Text fontSize="xs" color="fg.muted" fontFamily="mono">
            {environment} · acting as {identity.label} (id {identity.userId}) · rendered{" "}
            <time dateTime={renderedAt}>{renderedAt}</time>
          </Text>
        </Container>
      </Box>
    </Flex>
  );
}
