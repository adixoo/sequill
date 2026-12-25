"use client";

import { FileDownloadIcon, Menu01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, m } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppHeader } from "@/components/common/app-header";
import { AppProviders } from "@/components/common/app-providers";
import { DatabaseSwitcher } from "@/components/common/database-switcher";
import { Loader } from "@/components/common/pastel/loader";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { isDataFile, isDatabaseFile, useDbActions } from "@/hooks/use-db-actions";
import { useDatabases, useRestoreLastDatabase, useSchema } from "@/hooks/use-db";
import { quick } from "@/lib/motion";
import { takeHandedOffFile } from "@/lib/pending-file";
import { useDialogs } from "@/lib/store/dialogs";
import { useWorkspace } from "@/lib/store/workspace";
import { DialogHost } from "@/components/common/dialogs/dialog-host";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";
import { TableView } from "./table/table-view";
import { NoDatabase, NoTab } from "./welcome";

const chunkLoader = () => <Loader className="m-auto" size="sm" label="Loading" />;
// CodeMirror and the palette only download when first used.
const QueryConsole = dynamic(() => import("./query/query-console"), { loading: chunkLoader });
const CommandPalette = dynamic(() => import("./command-palette"));

function Workspace() {
  const { dbId, tabs, activeTabId, openTable } = useWorkspace();
  const openDialog = useDialogs((s) => s.open);
  const dbs = useDatabases();
  const schema = useSchema(dbId);
  const actions = useDbActions();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [dragging, setDragging] = useState(false);
  const density = useWorkspace((s) => s.density);

  useRestoreLastDatabase();

  // A file chosen on the landing page opens as soon as the editor is up.
  useEffect(() => {
    const file = takeHandedOffFile();
    if (file) void actions.openFile(file);
  }, [actions]);

  // "/app?table=orders" (links from the visualizer) opens that table once the schema is known.
  useEffect(() => {
    const table = new URLSearchParams(window.location.search).get("table");
    if (!table || !schema.data) return;
    if ([...schema.data.tables, ...schema.data.views].some((t) => t.name === table)) {
      openTable(table, { mode: "data" });
    }
    window.history.replaceState(null, "", window.location.pathname);
  }, [schema.data, openTable]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteLoaded(true);
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Drop a database file anywhere to open it; drop CSV/JSON to import it.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (!file) return;
      if (isDatabaseFile(file)) void actions.openFile(file);
      else if (isDataFile(file)) {
        if (useWorkspace.getState().dbId) openDialog({ kind: "import", file });
        else toast.error("Open or create a database first, then drop the file to import it.");
      } else void actions.openFile(file); // unknown extension: let SQLite decide
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [actions, openDialog]);

  const active = tabs.find((t) => t.id === activeTabId);
  const relation =
    active?.kind === "table"
      ? [...(schema.data?.tables ?? []), ...(schema.data?.views ?? [])].find(
          (r) => r.name === active.table,
        )
      : undefined;

  let content;
  if (!dbId) content = dbs.isLoading ? chunkLoader() : <NoDatabase />;
  else if (schema.error)
    content = (
      <div role="alert" className="m-auto max-w-md p-6 text-center">
        <p className="text-lg font-semibold text-ink">This database could not be opened</p>
        <p className="mt-2 text-sm text-ink-soft">{schema.error.message}</p>
      </div>
    );
  else if (!active) content = <NoTab schema={schema.data} />;
  else if (active.kind === "query")
    content = (
      <QueryConsole key={active.id} tabId={active.id} sql={active.sql} schema={schema.data} />
    );
  else if (!schema.data) content = chunkLoader();
  else if (!relation)
    content = (
      <p className="m-auto p-6 text-sm text-ink-muted">“{active.table}” no longer exists.</p>
    );
  else
    content = (
      <TableView
        key={active.id}
        dbId={dbId}
        tabId={active.id}
        relation={relation}
        schema={schema.data}
        view={active.view}
      />
    );

  return (
    <div data-density={density} className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <AppHeader
        page="editor"
        leading={
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 md:hidden"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <Icon icon={Menu01Icon} />
          </Button>
        }
        actions={
          <Button
            variant="outline"
            className="gap-2 text-ink-muted max-lg:w-(--button) max-lg:px-0"
            aria-label="Command palette"
            onClick={() => {
              setPaletteLoaded(true);
              setPaletteOpen(true);
            }}
          >
            <Icon icon={Search01Icon} />
            <span className="max-lg:hidden">Jump to…</span>
            <Kbd className="max-lg:hidden">Ctrl K</Kbd>
          </Button>
        }
      >
        <DatabaseSwitcher variant="inline" dbId={dbId} />
      </AppHeader>
      <div className="flex min-h-0 flex-1">
        <Sidebar
          dbId={dbId}
          schema={schema.data}
          className="w-72 shrink-0 border-r border-hairline max-md:hidden"
        />
        <main className="flex min-w-0 flex-1 flex-col">
          <TabBar schema={schema.data} />
          {content}
        </main>
      </div>
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        {/* No close button, so it never covers the first group's actions. Tap outside or Esc closes. */}
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[min(20rem,88vw)] p-0"
          aria-describedby={undefined}
        >
          <SheetTitle className="sr-only">Database navigation</SheetTitle>
          <Sidebar dbId={dbId} schema={schema.data} onNavigate={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>
      <DialogHost />
      {paletteLoaded && (
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} schema={schema.data} />
      )}
      <AnimatePresence>
        {dragging && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={quick}
            className="pointer-events-none fixed inset-3 z-50 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-sky-ink bg-canvas/92"
          >
            <Icon icon={FileDownloadIcon} className="size-10 text-sky-ink" aria-hidden />
            <p className="text-lg font-semibold text-ink">Drop to open</p>
            <p className="text-sm text-ink-soft">
              .sqlite / .db files open as databases · CSV and JSON import into tables
            </p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function EditorShell() {
  return (
    <AppProviders>
      <Workspace />
    </AppProviders>
  );
}
