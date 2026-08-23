import { Badge, Box, Card, Heading, HStack, Stack, Text } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";

/**
 * A reference page rather than a component: what the palette and the type scale
 * actually look like, so a token change is reviewable by eye.
 */
const meta = {
  title: "Design system/Tokens",
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const brandShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

export const Brand: Story = {
  render: () => (
    <Stack gap="6">
      <Stack gap="2">
        <Heading size="sm">Brand scale</Heading>
        <HStack gap="0" wrap="wrap">
          {brandShades.map((shade) => (
            <Stack key={shade} gap="1" align="center" w="20">
              <Box boxSize="20" bg={`brand.${shade}`} borderWidth="1px" borderColor="border" />
              <Text fontSize="xs" color="fg.muted" fontFamily="mono">
                {shade}
              </Text>
            </Stack>
          ))}
        </HStack>
      </Stack>

      <Stack gap="2">
        <Heading size="sm">Semantic slots</Heading>
        <Text fontSize="sm" color="fg.muted">
          What a component picks up from colorPalette="brand". These follow the colour mode.
        </Text>
        <HStack gap="2" wrap="wrap">
          <Badge colorPalette="brand">badge</Badge>
          <Badge colorPalette="brand" variant="solid">
            solid
          </Badge>
          <Badge colorPalette="brand" variant="outline">
            outline
          </Badge>
        </HStack>
      </Stack>
    </Stack>
  ),
};

export const Typography: Story = {
  render: () => (
    <Card.Root>
      <Card.Body>
        <Stack gap="4">
          <Heading size="2xl">Heading 2xl — page titles</Heading>
          <Heading size="sm" textTransform="uppercase" letterSpacing="wide">
            Heading sm — card labels
          </Heading>
          <Text>Body — the default paragraph size.</Text>
          <Text color="fg.muted">Body muted — secondary information.</Text>
          <Text fontFamily="mono">Mono — ids, slugs, timestamps.</Text>
        </Stack>
      </Card.Body>
    </Card.Root>
  ),
};
