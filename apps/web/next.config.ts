import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Everything runs in the browser (SQLite WASM + OPFS), so the app ships as static files.
  output: "export",
  reactCompiler: true,
  experimental: {
    // Policy for `next upgrade --agent` and upgrade reminders: flag security advisories only.
    agentUpgrade: "security",
  },
  turbopack: {
    // The shared UI (packages/ui) sits outside this app, so Turbopack's root is the workspace.
    // Workspace packages' TypeScript is compiled without being listed in `transpilePackages`.
    root: path.join(import.meta.dirname, "..", ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // The shared UI imports some files as text (`import sql from "./x.sql?raw"`, a Vite feature).
      "*.sql": { condition: { query: /[?&]raw(?=&|$)/ }, type: "raw" },
    },
  },
};

export default nextConfig;
