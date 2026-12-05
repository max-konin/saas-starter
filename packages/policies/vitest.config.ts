import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // As in the backend: istanbul, and the JSON reports CI comments with.
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      reporter: ["text-summary", "json-summary", "json"],
      reportOnFailure: true,
    },
  },
});
