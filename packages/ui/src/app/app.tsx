import { useEffect, type ComponentType } from "react";
import { EditorPage } from "@sequill/ui/pages/editor-page.tsx";
import { VisPage } from "@sequill/ui/pages/vis-page.tsx";
import { McpRequests } from "./mcp-requests";
import { APP_NAME } from "@sequill/ui/constants/index.ts";
import { ROUTES, usePathname } from "@sequill/ui/lib/router.ts";

const PAGES: Record<string, { title: string; Page: ComponentType }> = {
  [ROUTES.editor]: { title: "Editor", Page: EditorPage },
  [ROUTES.vis]: { title: "Schema", Page: VisPage },
};

/** Shows the page for the current path; unknown paths show the editor. */
export function App() {
  const pathname = usePathname();
  const { title, Page } = PAGES[pathname] ?? PAGES[ROUTES.editor];
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);
  return (
    <>
      <Page />
      <McpRequests />
    </>
  );
}
