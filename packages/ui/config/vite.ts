/** What the desktop app and sequill-cli share of their Vite setup; each adds its own dev server. */
import { fileURLToPath } from "node:url";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import type { UserConfig } from "vite";

/** Port of the dev server; the desktop app's `tauri.conf.json` (devUrl) points at it. */
const DEV_PORT = 5173;

export function appConfig(server: UserConfig["server"] = {}): UserConfig {
  return {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    publicDir: fileURLToPath(new URL("../public", import.meta.url)),
    server: {
      port: DEV_PORT,
      strictPort: true,
      // Rust builds write here; watching it would reload the page on every compile.
      watch: { ignored: ["**/src-tauri/**", "**/target/**", "**/crates/**"] },
      ...server,
    },
    preview: { port: 4173, strictPort: true },
  };
}
