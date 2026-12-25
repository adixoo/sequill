import { defineConfig } from "vitest/config";

/**
 * Unit tests: one function or module at a time. Integration tests: modules together against a
 * faked backend. SQLite itself is tested in Rust and by the desktop end-to-end tests. Both
 * include stress tests (large inputs, seeded random fuzzing).
 */
export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] } },
      {
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          // The drafts stress case saves a design thousands of times.
          testTimeout: 60_000,
        },
      },
    ],
  },
});
