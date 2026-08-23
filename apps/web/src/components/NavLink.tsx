import { chakra } from "@chakra-ui/react";
import { createLink } from "@tanstack/react-router";

/**
 * A Chakra-styled router link. `createLink` keeps the router's type-safe `to`
 * and `params` props, so a typo in a route path is still a compile error.
 */
const StyledLink = chakra("a", {
  base: {
    rounded: "full",
    px: "3",
    py: "1.5",
    fontSize: "sm",
    color: "fg.muted",
    textDecoration: "none",
    _hover: { bg: "bg.muted", color: "fg" },
    "&[data-status=active]": { bg: "brand.subtle", color: "brand.fg", fontWeight: "medium" },
  },
});

export const NavLink = createLink(StyledLink);
