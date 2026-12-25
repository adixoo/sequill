"use client";

import { useEffect } from "react";
import { useDbActions } from "@sequill/ui/hooks/use-db-actions.ts";
import { appConfig } from "@sequill/ui/lib/app-config.ts";
import { takeHandedOffFile } from "@/lib/pending-file";

/** A file chosen on the landing page opens as soon as the editor is up. Renders nothing. */
export function HandedOffFile() {
  const actions = useDbActions();
  useEffect(() => {
    if (window.location.pathname !== appConfig.routes.editor) return;
    const file = takeHandedOffFile();
    if (file) void actions.openFile(file);
    // Only once, when the editor starts; `actions` changes with every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
