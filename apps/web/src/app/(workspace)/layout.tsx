import type { ReactNode } from "react";
import { WorkspaceApp } from "@/components/app/workspace-app";

/**
 * The editor (/app) and the schema designer (/vis) share this layout, so moving between them
 * (or going back) keeps the running app instead of mounting a new one. The pages only carry
 * the address and its metadata; the app itself picks what to show from the address.
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <WorkspaceApp />
      {children}
    </>
  );
}
