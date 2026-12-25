import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/caveat/400.css";
import "@sequill/ui/styles/globals.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { setBackend } from "@sequill/ui/lib/backend.ts";
import type { Backend } from "@sequill/ui/types/lib/backend.ts";
import { App } from "./app";
import { Providers } from "./providers";

/** Starts the app in index.html's #root, on the backend its entry point gives. */
export function mountApp(backend: Backend): void {
  setBackend(backend);
  const root = document.getElementById("root");
  if (!root) throw new Error("index.html has no #root element");
  createRoot(root).render(
    <StrictMode>
      <Providers>
        <App />
      </Providers>
    </StrictMode>,
  );
}
