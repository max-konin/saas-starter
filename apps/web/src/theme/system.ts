import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";

/**
 * The design system for the app. Tokens live here, not in components, so a
 * change to the palette or the type scale is one edit rather than a search.
 */
const config = defineConfig({
  globalCss: {
    "html, body": {
      bg: "bg",
      color: "fg",
    },
  },
  theme: {
    tokens: {
      fonts: {
        heading: { value: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" },
        body: { value: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" },
        mono: { value: "ui-monospace, SFMono-Regular, SF Mono, Menlo, monospace" },
      },
      colors: {
        brand: {
          50: { value: "#eef6f3" },
          100: { value: "#d3e8e0" },
          200: { value: "#a8d1c2" },
          300: { value: "#77b6a0" },
          400: { value: "#4a9880" },
          500: { value: "#2d7a63" },
          600: { value: "#1f5f4d" },
          700: { value: "#194c3e" },
          800: { value: "#143c31" },
          900: { value: "#0f2b23" },
        },
      },
    },
    semanticTokens: {
      colors: {
        brand: {
          // the slots Chakra reads when a component gets colorPalette="brand"
          solid: { value: { base: "{colors.brand.600}", _dark: "{colors.brand.400}" } },
          contrast: { value: { base: "white", _dark: "{colors.brand.900}" } },
          fg: { value: { base: "{colors.brand.700}", _dark: "{colors.brand.200}" } },
          muted: { value: { base: "{colors.brand.100}", _dark: "{colors.brand.800}" } },
          subtle: { value: { base: "{colors.brand.50}", _dark: "{colors.brand.900}" } },
          emphasized: { value: { base: "{colors.brand.200}", _dark: "{colors.brand.700}" } },
          focusRing: { value: { base: "{colors.brand.600}", _dark: "{colors.brand.400}" } },
        },
      },
    },
  },
});

export const system = createSystem(defaultConfig, config);
