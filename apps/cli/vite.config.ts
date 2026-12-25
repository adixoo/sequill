import { defineConfig } from "vite";
import { appConfig } from "../../packages/ui/config/vite.ts";

/** Where `sequill-cli start` listens by default (`DEFAULT_PORT` in `daemon.rs`). */
const API = "http://127.0.0.1:7380";

export default defineConfig(
  appConfig({
    // The API is sequill-cli's; it refuses other origins, so the proxy presents its own.
    proxy: { "/api": { target: API, changeOrigin: true, headers: { origin: API } } },
  }),
);
