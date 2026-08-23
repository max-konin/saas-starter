import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

// The deployment runtime is selected here and nowhere else: application code
// (routes, loaders, server functions) is identical across presets.
// `bun` matches the runtime the rest of this monorepo already runs on.
// Swap to "node-server", "vercel", "netlify", … without touching src/.
const preset = process.env.DEPLOY_PRESET ?? "bun";

export default defineConfig({
  plugins: [
    // tanstackStart() MUST come before viteReact().
    tanstackStart(),
    nitro({ preset }),
    viteReact(),
  ],
});
