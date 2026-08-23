import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /**
     * Use-cases log what they decided, which is what you want in a server and
     * not what you want scrolling past a green test run. `passed-only` keeps
     * the output of a failing test — including every line it logged and every
     * statement it issued — and drops the rest.
     */
    silent: "passed-only",
  },
});
