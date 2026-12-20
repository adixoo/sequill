"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/common/app-header";
import { AppProviders } from "@/components/common/app-providers";
import { DatabaseSwitcher } from "@/components/common/database-switcher";
import { DialogHost } from "@/components/common/dialogs/dialog-host";
import { Loader } from "@/components/common/pastel/loader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDatabases, useRestoreLastDatabase, useSchema } from "@/hooks/use-db";
import { useWorkspace } from "@/lib/store/workspace";
import { BLANK_DESIGN, hasUnsavedDesign, writeDraft } from "@/lib/vis/drafts";
import { EMPTY_DRAFT } from "@/lib/vis/model";
import { Designer } from "./designer";

/** Somewhere to go that would leave the current design: another database, a blank design, the editor. */
type Leave = { kind: "db"; id: string } | { kind: "blank" } | { kind: "editor" };

function Visualizer() {
  useRestoreLastDatabase();
  const router = useRouter();
  const dbId = useWorkspace((s) => s.dbId);
  const setDb = useWorkspace((s) => s.setDb);
  const dbs = useDatabases();
  // Blank mode is tied to the database that was open when it was chosen, so any
  // switch (including creating or opening a database from the menu) leaves it.
  const [blankAt, setBlankAt] = useState<string | null | undefined>(undefined);
  // With no saved databases there is nothing to visualize yet, so start a blank design.
  const blank = blankAt === dbId || dbs.data?.length === 0;
  const activeDb = blank ? null : dbId;
  const schema = useSchema(activeDb);
  const current = dbs.data?.find((d) => d.id === activeDb);
  const storageKey = blank ? BLANK_DESIGN : activeDb;
  const [pending, setPending] = useState<Leave | null>(null);
  const [badgeSlot, setBadgeSlot] = useState<HTMLDivElement | null>(null);

  const go = (to: Leave) => {
    if (to.kind === "editor") router.push("/app");
    else if (to.kind === "blank") setBlankAt(dbId);
    else {
      setBlankAt(undefined);
      setDb(to.id);
    }
  };

  /** The real database only changes on save, so leaving with a design asks what to do with it. */
  const leave = (to: Leave) => {
    const same =
      (to.kind === "db" && to.id === activeDb && !blank) || (to.kind === "blank" && blank);
    if (same) return;
    if (storageKey && hasUnsavedDesign(storageKey)) setPending(to);
    else go(to);
  };

  const ready = blank || (activeDb !== null && schema.data !== undefined);
  const designName = blank ? "the blank design" : (current?.name ?? "this database");

  return (
    <div data-density="compact" className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <AppHeader page="schema" onPageChange={() => leave({ kind: "editor" })}>
        <DatabaseSwitcher
          variant="inline"
          dbId={activeDb}
          onSwitch={(id) => leave({ kind: "db", id })}
          blankDesign={{ active: blank, onSelect: () => leave({ kind: "blank" }) }}
        />
        {/* The designer shows its save state here: "Unsaved" (click to save), "Saved". */}
        <div ref={setBadgeSlot} className="flex shrink-0 items-center" />
      </AppHeader>
      {ready ? (
        <Designer
          key={storageKey!}
          storageKey={storageKey!}
          dbId={activeDb}
          dbName={blank ? "Blank design" : (current?.name ?? "Database")}
          schema={schema.data}
          badgeSlot={badgeSlot}
          onDatabaseCreated={(id) => {
            setBlankAt(undefined);
            setDb(id);
          }}
        />
      ) : schema.error ? (
        <p role="alert" className="m-auto max-w-md p-6 text-center text-sm text-ink-soft">
          This database could not be opened: {schema.error.message}
        </p>
      ) : (
        <Loader className="m-auto" size="sm" label="Reading the schema" />
      )}

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>You have unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>
              {blank
                ? "The blank design hasn't been saved as a database yet."
                : `Your design hasn't been saved to ${designName}, so the database is unchanged.`}{" "}
              Keep it as a draft to finish later, or discard it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <Button
              variant="ghost"
              className="text-rose-ink"
              onClick={() => {
                if (storageKey) writeDraft(storageKey, EMPTY_DRAFT);
                const to = pending!;
                setPending(null);
                go(to);
              }}
            >
              Discard changes
            </Button>
            <AlertDialogAction
              onClick={() => {
                const to = pending!;
                setPending(null);
                go(to);
              }}
            >
              Keep as draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DialogHost />
    </div>
  );
}

export default function VisShell() {
  return (
    <AppProviders>
      <Visualizer />
    </AppProviders>
  );
}
