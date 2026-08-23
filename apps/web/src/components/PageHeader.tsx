import { Heading, Stack, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";

export type PageHeaderProps = {
  readonly title: string;
  /** Heading level. There is one `h1` per page, so nested uses drop to `h2`. */
  readonly as?: "h1" | "h2";
  /** Small line above the title — context, not a subtitle. */
  readonly eyebrow?: string;
  readonly description?: string;
  /** Primary action for the page, aligned with the title. */
  readonly action?: ReactNode;
};

export function PageHeader({ title, as = "h1", eyebrow, description, action }: PageHeaderProps) {
  return (
    <Stack direction="row" justify="space-between" align="start" gap="4" wrap="wrap">
      <Stack gap="1">
        {eyebrow ? (
          <Text fontSize="sm" color="fg.muted">
            {eyebrow}
          </Text>
        ) : null}
        <Heading as={as} size="2xl" letterSpacing="tight">
          {title}
        </Heading>
        {description ? <Text color="fg.muted">{description}</Text> : null}
      </Stack>
      {action}
    </Stack>
  );
}
