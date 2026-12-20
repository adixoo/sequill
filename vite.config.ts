import { fileURLToPath } from "node:url";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Port of the dev server. */
const DEV_PORT = 5173;
/** Where `sequill-cli start` listens by default (`DEFAULT_PORT` in `daemon.rs`). */
const API = "http://127.0.0.1:7380";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
  resolve: { alias: [{ find: "@", replacement: src }] },
  server: {
    port: DEV_PORT,
    strictPort: true,
    // The API is sequill-cli's; it refuses other origins, so the proxy presents its own.
    proxy: { "/api": { target: API, changeOrigin: true, headers: { origin: API } } },
    // Rust builds write here; watching it would reload the page on every compile.
    watch: { ignored: ["**/target/**", "**/crates/**"] },
  },
  preview: { port: 4173, strictPort: true },
});
