import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/react-vite";

const viteConfigPath = fileURLToPath(new URL("./vite.config.ts", import.meta.url));

const config: StorybookConfig = {
  core: { disableTelemetry: true },
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs"],
  framework: {
    name: "@storybook/react-vite",
    options: {
      builder: { viteConfigPath },
    },
  },
};

export default config;
