/**
 * Architecture rules, as checks rather than conventions.
 *
 * Each rule below states a decision this repository already made in prose — a
 * README, a module's layout — so that breaking it fails `bun run check:architecture`
 * instead of waiting for a reviewer to notice. An agent optimises the change in
 * front of it; these rules are what keeps the whole system's shape in view.
 *
 * Violations that predate a rule live in `.dependency-cruiser-known-violations.json`
 * and do not fail the check; any new one does. Shrink that file, never grow it:
 * regenerate it only after fixing violations (`bun run check:architecture:baseline`).
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "A cycle means neither side can be understood, tested or moved without the other.",
      from: {},
      to: { circular: true },
    },
    {
      name: "module-public-api",
      severity: "error",
      comment:
        "A backend module reaches into another only through that module's index.ts. " +
        "What a module exports is its contract; everything else may change without notice.",
      from: { path: "^apps/backend/src/modules/([^/]+)/" },
      to: {
        path: "^apps/backend/src/modules/",
        pathNot: ["^apps/backend/src/modules/$1/", "^apps/backend/src/modules/[^/]+/index\\.ts$"],
      },
    },
    {
      name: "shared-not-to-modules",
      severity: "error",
      comment:
        "src/shared is infrastructure every module builds on, so it cannot know any of them. " +
        "When shared needs something from a module, invert the dependency (see MembershipLookup).",
      from: { path: "^apps/backend/src/shared/" },
      to: { path: "^apps/backend/src/modules/" },
    },
    {
      name: "db-only-in-models",
      severity: "error",
      comment:
        "Only models/ talk to the database. Use-cases and HTTP handlers call queries and " +
        "mutations, so every SQL statement has one home and one direct test.",
      from: {
        path: "^apps/backend/src/modules/[^/]+/(use-cases|http)/",
        pathNot: "\\.test\\.ts$",
      },
      to: { path: "drizzle-orm" },
    },
    {
      name: "policies-is-a-leaf",
      severity: "error",
      comment:
        "@repo/policies is evaluated by both the API and the console, so it depends on nothing " +
        "but itself — see its README.",
      from: { path: "^packages/policies/", pathNot: "\\.test\\.ts$" },
      to: { pathNot: "^packages/policies/" },
    },
    {
      name: "packages-not-to-apps",
      severity: "error",
      comment: "Packages are what apps share; an app is never a dependency of anything.",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "apps-independent",
      severity: "error",
      comment:
        "The API and the console meet only in @repo/contracts. Importing another app's " +
        "source couples two deployables behind the contract's back.",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // node_modules stays out of `exclude`: that would drop the edges to npm packages too,
    // and db-only-in-models is a rule about exactly such an edge
    // build and test output — the same directories .gitignore keeps out
    exclude: {
      path:
        "(^|/)(dist|build|out|coverage|\\.output|\\.tanstack|\\.nitro|storybook-static|" +
        "test-results|playwright-report|\\.playwright)/|routeTree\\.gen\\.ts$",
    },
    // keep `import type` edges: a type is a dependency too, and the rules hold for it
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs"],
    },
  },
};
