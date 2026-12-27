import { storedAtCapitalized } from "@sequill/ui/lib/app-config.ts";
import {
  ChevronsUpDown,
  Download,
  FileUp,
  FolderOpen,
  Pencil,
  Plus,
  Sparkles,
  Trash,
} from "@sequill/ui/components/atoms/icons.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { useDbActions } from "@sequill/ui/hooks/use-db-actions.ts";
import { useDatabases } from "@sequill/ui/hooks/use-db.ts";
import { useIsMobile } from "@sequill/ui/hooks/use-mobile.ts";
import type { DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import type { DatabaseScope } from "@sequill/ui/types/hooks/use-db.ts";
import { DialectIcon } from "@sequill/ui/components/molecules/dialect-icon.tsx";
import { formatBytes } from "@sequill/ui/utils/data/format.ts";
import { useDialogs } from "@sequill/ui/store/dialogs.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import { cn } from "@sequill/ui/utils/index.ts";

interface DatabaseSwitcherProps {
  /** The database shown as current; null when none is open. */
  dbId: string | null;
  /** Lets a page step in before switching (e.g. to ask about unsaved work). Defaults to switching. */
  onSwitch?(dbId: string): void;
  /** "designer" also lists designs of other databases (the schema page). */
  scope?: DatabaseScope;
  /** The schema page marks databases with an unsaved schema design. */
  hasDraft?(dbId: string): boolean;
  /** The schema page can also make a database from another database's schema. */
  onImportSchema?(): void;
  /** Replaces the plain "new database" dialog (the schema page asks which database first). */
  onNewDatabase?(): void;
  className?: string;
}

/**
 * The databases on this computer and what you can do with them, as a header control. The same
 * list and actions appear in the editor and on the schema page.
 */
export function DatabaseSwitcher({
  dbId,
  onSwitch,
  scope = "editor",
  hasDraft,
  onImportSchema,
  onNewDatabase,
  className,
}: DatabaseSwitcherProps) {
  const dbs = useDatabases(scope);
  const databases = dbs.data?.filter((d) => !d.dialect);
  const designs = dbs.data?.filter((d) => d.dialect) ?? [];
  const setDb = useWorkspace((s) => s.setDb);
  const openDialog = useDialogs((s) => s.open);
  const actions = useDbActions();
  const current = dbs.data?.find((d) => d.id === dbId);
  const switchTo = onSwitch ?? setDb;
  const label = current?.name ?? "No database";
  const row = (d: DbInfo) => (
    <DropdownMenuRadioItem key={d.id} value={d.id} title={d.path ?? undefined}>
      <DialectIcon dialect={d.dialect ?? "sqlite"} className="size-(--icon)" />
      <span className="truncate">{d.name}</span>
      {hasDraft?.(d.id) && (
        <span className="q-table-head shrink-0 text-peach-ink" title="Has an unsaved schema design">
          draft
        </span>
      )}
      {d.dialect ? (
        <span className="q-table-head ml-auto text-ink-muted">{d.dialect}</span>
      ) : (
        <span className="ml-auto font-mono text-[0.6875rem] text-ink-muted">
          {formatBytes(d.sizeBytes)}
        </span>
      )}
    </DropdownMenuRadioItem>
  );
  // A submenu doesn't fit beside the menu on a phone, so there the downloads are in the menu itself.
  const isMobile = useIsMobile();
  const downloads = current && (
    <>
      <DropdownMenuItem onSelect={() => void actions.download(current)}>
        {isMobile && <Download />}
        {isMobile ? "Download file" : "SQLite file"}
        <span className="ml-auto font-mono text-[0.6875rem] text-ink-muted">.sqlite</span>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => void actions.downloadDump(current)}>
        {isMobile && <Download />}
        {isMobile ? "Download SQL dump" : "SQL dump"}
        <span className="ml-auto font-mono text-[0.6875rem] text-ink-muted">.sql</span>
      </DropdownMenuItem>
    </>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Database: ${label}`}
          className={cn("h-8 w-56 justify-between gap-2 text-left max-sm:w-40", className)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <DialectIcon
              dialect={current ? (current.dialect ?? "sqlite") : ""}
              className="size-(--icon) text-ink-muted"
            />
            <span className="truncate text-sm font-semibold text-ink">{label}</span>
            {current && (
              <span className="font-mono text-[0.6875rem] text-ink-muted max-sm:hidden">
                {formatBytes(current.sizeBytes)}
              </span>
            )}
          </span>
          <ChevronsUpDown className="text-ink-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-64"
      >
        {/* Radio items mark the open database with a check, not only a colour. */}
        <DropdownMenuRadioGroup
          aria-label={storedAtCapitalized()}
          value={current?.id ?? ""}
          onValueChange={switchTo}
        >
          {databases?.map(row)}
        </DropdownMenuRadioGroup>
        {databases?.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-ink-muted">Nothing saved yet</p>
        )}
        {designs.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="q-label text-ink-muted">
              Designs of other databases
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup value={current?.id ?? ""} onValueChange={switchTo}>
              {designs.map(row)}
            </DropdownMenuRadioGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onNewDatabase ?? (() => openDialog({ kind: "newDatabase" }))}>
          <Plus /> New empty database
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void actions.pickFile()}>
          <FolderOpen /> Open a file…
        </DropdownMenuItem>
        {onImportSchema && (
          <DropdownMenuItem onSelect={onImportSchema}>
            <FileUp /> Import a schema…
          </DropdownMenuItem>
        )}
        {/* For a first look; later it is in the command palette. */}
        {databases?.length === 0 && (
          <DropdownMenuItem onSelect={() => void actions.createSample()}>
            <Sparkles /> Create sample database
          </DropdownMenuItem>
        )}
        {current && (
          <>
            <DropdownMenuSeparator />
            {current.path && (
              <p
                className="truncate px-2 py-1.5 font-mono text-[0.6875rem] text-ink-muted"
                title={current.path}
              >
                Changes save to {current.path}
              </p>
            )}
            <DropdownMenuItem
              onSelect={() =>
                openDialog({ kind: "renameDatabase", dbId: current.id, name: current.name })
              }
            >
              <Pencil /> Rename
            </DropdownMenuItem>
            {/* A design is kept as a SQLite file inside Sequill; its real SQL comes from Export. */}
            {!current.dialect && isMobile && downloads}
            {!current.dialect && !isMobile && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Download /> Download
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-44">{downloads}</DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => openDialog({ kind: "deleteDatabase", db: current })}
            >
              <Trash /> {current.path ? "Remove from list" : "Delete"}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
