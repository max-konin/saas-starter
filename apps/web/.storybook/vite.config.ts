import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Storybook renders components in isolation, so the app's vite.config.ts is the
// wrong config for it: the TanStack Start plugin and the deployment preset
// would try to build a server and a route tree around every story.
export default defineConfig({
  plugins: [viteReact()],
});
