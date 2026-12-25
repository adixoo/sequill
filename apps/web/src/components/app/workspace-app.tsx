"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useEffect } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { AppBoot } from "@sequill/ui/components/templates/app-boot.tsx";
import { Providers } from "@sequill/ui/app/providers.tsx";
import { configureApp } from "@sequill/ui/lib/app-config.ts";
import { setBackend } from "@sequill/ui/lib/backend.ts";
import type { BootStep } from "@sequill/ui/types/components/templates/app-boot.ts";
import { APP_NAME } from "@/lib/constants";
import { webBackend } from "@/lib/backend";

// The shared UI reads its app and backend while it renders, so they are set when this module
// loads, but not on the server, which only renders the loader (nothing there has a browser).
if (typeof window !== "undefined") {
  configureApp({
    name: APP_NAME,
    routes: { editor: "/app", vis: "/vis" },
    homeHref: "/",
    storedAt: "in this browser",
    // Rendered inside the data providers of the editor and the designer.
    Extras: WebExtras,
    guideOnFirstRun: false,
  });
  setBackend(webBackend);
}

// The window handoff and the file from the landing page are only needed once the app is up, so
// they stay out of the first load, like the shells.
const LoadedExtras = lazy(() => import("./web-extras"));

function WebExtras() {
  return (
    <Suspense fallback={null}>
      <LoadedExtras />
    </Suspense>
  );
}

const BOOT_STEPS: readonly BootStep[] = [
  { stage: "engine", label: "Loading SQLite engine" },
  { stage: "storage", label: "Opening browser storage" },
];

const NO_STORAGE =
  "This browser can't store databases (no Origin Private File System). Try a current Chrome, Edge, Firefox or Safari, outside private browsing.";

const unsupported = () =>
  typeof navigator !== "undefined" && !navigator.storage?.getDirectory ? NO_STORAGE : null;

/** Browsers may delete a site's storage when space runs low; ask them to keep the databases. */
const requestPersistentStorage = () => void navigator.storage.persist?.().catch(() => false);

const loadEditor = () =>
  import("@sequill/ui/features/editor/components/editor-shell.tsx").then((m) => m.default);
const loadVisualizer = () =>
  import("@sequill/ui/features/vis/components/vis-shell.tsx").then((m) => m.default);

const backHome = (
  <Button variant="ghost" asChild>
    <Link href="/">Back to home</Link>
  </Button>
);

/** The editor or the schema designer, chosen by the address, on the web backend. */
export function WorkspaceApp() {
  const designer = usePathname().startsWith("/vis");

  // The switch in the header changes only the address, so Next leaves the page's title as it was.
  useEffect(() => {
    document.title = `${designer ? "Schema" : "Editor"} · ${APP_NAME}`;
  }, [designer]);

  return (
    <Providers>
      <AppBoot
        // A page of its own: moving to the other one boots and loads it like a fresh start.
        key={designer ? "vis" : "editor"}
        load={designer ? loadVisualizer : loadEditor}
        name={designer ? "the schema visualizer" : "the editor"}
        steps={BOOT_STEPS}
        unsupported={unsupported}
        onReady={requestPersistentStorage}
        errorActions={backHome}
      />
    </Providers>
  );
}
