import { Badge, Card, DataList, Heading, Stack } from "@chakra-ui/react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "../components/PageHeader";
import { getServerInfo } from "../shared/system/functions";

export const Route = createFileRoute("/")({
  // Per-route SSR mode. `true` is the default and is spelled out here as the
  // place each route makes the choice:
  //   true          — beforeLoad, loader and render all run on the server
  //   "data-only"   — loader runs on the server, the component renders in the
  //                   browser (for components that need the DOM to lay out)
  //   false         — neither runs on the server (browser-only state)
  ssr: true,
  // Loaders are isomorphic: this one runs on the server during SSR and in the
  // browser on client navigation. The server function it calls is not.
  loader: () => getServerInfo(),
  component: HomePage,
});

function HomePage() {
  const { appName, environment, operator, renderedAt, tenantCount } = Route.useLoaderData();

  return (
    <Stack gap="8">
      <PageHeader
        eyebrow={`Signed in as ${operator}`}
        title={appName}
        description="Base application shell. Routes go in src/routes."
      />

      <Card.Root>
        <Card.Header>
          <Heading as="h2" size="sm" textTransform="uppercase" letterSpacing="wide">
            Runtime
          </Heading>
        </Card.Header>
        <Card.Body>
          <DataList.Root orientation="horizontal">
            <DataList.Item>
              <DataList.ItemLabel>Environment</DataList.ItemLabel>
              <DataList.ItemValue fontFamily="mono">{environment}</DataList.ItemValue>
            </DataList.Item>
            <DataList.Item>
              <DataList.ItemLabel>API</DataList.ItemLabel>
              <DataList.ItemValue>
                {tenantCount === undefined ? (
                  <Badge colorPalette="red">unavailable</Badge>
                ) : (
                  <Badge colorPalette="brand">{tenantCount} tenants</Badge>
                )}
              </DataList.ItemValue>
            </DataList.Item>
            <DataList.Item>
              <DataList.ItemLabel>Rendered on the server at</DataList.ItemLabel>
              <DataList.ItemValue fontFamily="mono">
                <time dateTime={renderedAt}>{renderedAt}</time>
              </DataList.ItemValue>
            </DataList.Item>
          </DataList.Root>
        </Card.Body>
      </Card.Root>
    </Stack>
  );
}
