import { defineConfig } from "vite";
import { appConfig } from "../../packages/ui/config/vite.ts";

export default defineConfig({
  ...appConfig(),
  // Keep Tauri's and Rust's output visible while `tauri dev` runs.
  clearScreen: false,
});
