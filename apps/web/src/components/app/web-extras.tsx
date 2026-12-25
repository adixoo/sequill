"use client";

import { useLayoutEffect } from "react";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import { StorageHandoff } from "@/components/common/storage-handoff";
import { HandedOffFile } from "./handed-off-file";

/** What the web app adds inside the editor's and designer's data providers. Loaded with them. */
export default function WebExtras() {
  // The shared UI puts the density on <html> (menus render outside the app) when it loads and
  // when it changes. The landing page must not inherit it when the visitor goes back there
  // without a reload, and it must be there again when they return.
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.density = useWorkspace.getState().density;
    return () => void delete dataset.density;
  }, []);
  return (
    <>
      <StorageHandoff />
      <HandedOffFile />
    </>
  );
}
