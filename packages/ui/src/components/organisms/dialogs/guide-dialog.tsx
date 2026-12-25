import { useEffect, type ReactNode } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@sequill/ui/components/atoms/dialog.tsx";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@sequill/ui/components/atoms/responsive-dialog.tsx";
import { StepNumber } from "@sequill/ui/components/molecules/step-number.tsx";
import { STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import { appConfig } from "@sequill/ui/lib/app-config.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { readJson, writeJson } from "@sequill/ui/lib/storage.ts";
import { useDialogs } from "@sequill/ui/store/dialogs.ts";

/** Opens the guide the first time the app starts here (once per browser or install). */
export function useFirstRunGuide(): void {
  const open = useDialogs((s) => s.open);
  useEffect(() => {
    if (appConfig.guideOnFirstRun && !readJson(STORAGE_KEYS.guideSeen, false)) {
      open({ kind: "guide" });
    }
  }, [open]);
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <StepNumber n={n} size="md" />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="text-sm leading-relaxed text-ink-soft">{children}</p>
      </div>
    </li>
  );
}

/** What the app does and how its parts fit together; shown on first start and from the palette. */
export function GuideDialog({ onClose }: { onClose(): void }) {
  const openDialog = useDialogs((s) => s.open);
  const { files, mcp, agents, dialects } = getBackend();
  useEffect(() => writeJson(STORAGE_KEYS.guideSeen, true), []);

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
      <ResponsiveDialogContent className="max-h-[92dvh] gap-6 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Welcome to {appConfig.name}</DialogTitle>
          <DialogDescription>
            A SQLite editor and schema designer. Everything stays {appConfig.storedAt} and works
            offline.
          </DialogDescription>
        </DialogHeader>
        <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <Step n={1} title="Open or create a database">
            {files.command ? (
              <>
                Start an empty database or try the sample shop. To edit a .sqlite file where it is,
                run <code>{files.command}</code>.
              </>
            ) : files.pick ? (
              <>
                Open a .sqlite file and it&apos;s edited where it is, start an empty database, or
                try the sample shop.
              </>
            ) : (
              <>
                Open a .sqlite file to work on a copy kept {appConfig.storedAt} (the file itself
                isn&apos;t changed; download the copy when you&apos;re done), start an empty
                database, or try the sample shop.
              </>
            )}
          </Step>
          <Step n={2} title="Browse and edit data">
            The editor shows each table as a grid: filter, sort, edit cells, import CSV or JSON, and
            run SQL in the console.
          </Step>
          <Step n={3} title="Design the schema">
            Schema in the top bar draws your tables as a diagram you can edit. Changes stay a draft
            you can compare with the saved schema; nothing touches the database until you review the
            SQL and save.
            {dialects &&
              " Import a schema from PostgreSQL, MySQL, SQL Server and others, or export yours for them."}
          </Step>
          {mcp ? (
            <Step n={4} title="Work with an AI assistant">
              Connect Claude, Cursor and others with the MCP button. They can read your databases,
              change them when you allow it, and draft schema designs for you to review.
            </Step>
          ) : agents ? (
            <Step n={4} title="Work with an AI agent">
              Agents use the same databases through <code>sequill-cli</code>: they query, change
              data, draft schema designs for you to review and show things here. Run{" "}
              <code>sequill-cli install-skill --agent all</code> to teach your agents how, and see
              what they did under History.
            </Step>
          ) : null}
        </ol>
        <DialogFooter>
          {mcp && (
            <Button variant="ghost" onClick={() => openDialog({ kind: "mcp" })}>
              Connect an assistant
            </Button>
          )}
          <Button autoFocus onClick={onClose}>
            Get started
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
