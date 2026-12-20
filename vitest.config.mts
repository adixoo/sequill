import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

/**
 * Unit tests: one function or module at a time. Integration tests: modules together against a
 * faked backend. SQLite and the server are tested in Rust (`cargo test`). Both include stress
 * tests (large inputs, seeded random fuzzing).
 */
export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] },
      },
      {
        resolve: { alias },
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
