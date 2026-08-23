import { Box, Container, Flex, HStack, Text } from "@chakra-ui/react";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { HydrationMarker } from "../components/HydrationMarker";
import { NavLink } from "../components/NavLink";
import { PersonaSwitcher } from "../components/PersonaSwitcher";
import { RouteError } from "../components/RouteError";
import { RouteNotFound } from "../components/RouteNotFound";
import { ColorModeButton } from "../components/ui/color-mode";
import { Provider } from "../components/ui/provider";
import { getServerInfo } from "../shared/system/functions";

const RouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((module) => ({
        default: module.TanStackRouterDevtools,
      })),
    )
  : null;

const appName = import.meta.env.VITE_APP_NAME ?? "SaaS Starter";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: appName },
      { name: "description", content: "Tenant administration for the SaaS starter." },
    ],
  }),
  // The shell needs the acting identity, and the footer reports the runtime.
  loader: () => getServerInfo(),
  staleTime: 30_000,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: RootComponent,
});

/**
 * The root route owns the whole document, not just a mount node: `<html>`,
 * `<head>` and `<body>` are rendered by React and streamed to the browser.
 * `<HeadContent />` collects the `head` of every matched route; `<Scripts />`
 * emits the client bundle and the streamed loader data.
 */
function RootComponent() {
  const { identity, environment, renderedAt } = Route.useLoaderData();

  return (
    // the colour-mode script writes a class onto <html> before hydration
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Provider defaultTheme="system">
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
        </Provider>

        <HydrationMarker />

        {RouterDevtools ? (
          <Suspense fallback={null}>
            <RouterDevtools position="bottom-right" />
          </Suspense>
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}
