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
    /**
     * Istanbul rather than V8: these tests run on Bun, which has no V8 to ask,
     * while istanbul counts with code it adds to the source. The JSON reports
     * are what CI turns into the pull request comment.
     */
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/test/**"],
      reporter: ["text-summary", "json-summary", "json"],
      reportOnFailure: true,
    },
  },
});
