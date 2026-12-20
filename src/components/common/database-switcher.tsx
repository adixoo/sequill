"use client";

import {
  DatabaseIcon,
  Delete02Icon,
  Download01Icon,
  FileScriptIcon,
  FolderOpenIcon,
  PencilEdit01Icon,
  PencilRulerIcon,
  PlusSignIcon,
  SparklesIcon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { useDbActions } from "@/hooks/use-db-actions";
import { useDatabases } from "@/hooks/use-db";
import { DB_FILE_ACCEPT } from "@/lib/constants";
import { formatBytes } from "@/lib/data/format";
import { useDialogs } from "@/lib/store/dialogs";
import { useWorkspace } from "@/lib/store/workspace";
import { cn } from "@/lib/utils";
import { BLANK_DESIGN, hasUnsavedDesign } from "@/lib/vis/drafts";

interface DatabaseSwitcherProps {
  /** The database shown as current; null when none (or a blank design) is open. */
  dbId: string | null;
  /** Lets a page step in before switching (e.g. to ask about unsaved work). Defaults to switching. */
  onSwitch?(dbId: string): void;
  /** The schema page also offers a design that isn't tied to any database. */
  blankDesign?: { active: boolean; onSelect(): void };
  /** "panel" fills a sidebar; "inline" is a single-line header control. */
  variant?: "panel" | "inline";
  className?: string;
}

/**
 * The databases saved in this browser and what you can do with them. The same
 * list and actions appear in the editor and on the schema page.
 */
export function DatabaseSwitcher({
  dbId,
  onSwitch,
  blankDesign,
  variant = "panel",
  className,
}: DatabaseSwitcherProps) {
  const dbs = useDatabases();
  const setDb = useWorkspace((s) => s.setDb);
  const openDialog = useDialogs((s) => s.open);
  const actions = useDbActions();
  const current = blankDesign?.active ? undefined : dbs.data?.find((d) => d.id === dbId);
  const switchTo = onSwitch ?? setDb;
  const label = blankDesign?.active ? "Blank design" : (current?.name ?? "No database");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Database: ${label}`}
          className={cn(
            "justify-between gap-2 text-left",
            variant === "panel"
              ? "h-auto w-full py-1.5"
              : "h-8 w-56 min-w-0 max-sm:w-auto max-sm:flex-1",
            className,
          )}
        >
          {variant === "panel" ? (
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-ink">{label}</span>
              <span className="font-mono text-[0.6875rem] text-ink-muted">
                {current ? formatBytes(current.sizeBytes) : `${dbs.data?.length ?? 0} saved`}
              </span>
            </span>
          ) : (
            <span className="flex min-w-0 items-center gap-2">
              {blankDesign?.active ? (
                <Icon icon={PencilRulerIcon} className="text-ink-muted" aria-hidden />
              ) : (
                <Icon icon={DatabaseIcon} className="text-ink-muted" aria-hidden />
              )}
              <span className="truncate text-sm font-semibold text-ink">{label}</span>
              {current && (
                <span className="font-mono text-[0.6875rem] text-ink-muted max-sm:hidden">
                  {formatBytes(current.sizeBytes)}
                </span>
              )}
            </span>
          )}
          <Icon icon={UnfoldMoreIcon} className="text-ink-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-64"
      >
        <DropdownMenuLabel className="pn-eyebrow text-ink-muted">In this browser</DropdownMenuLabel>
        {dbs.data?.map((d) => (
          <DropdownMenuItem
            key={d.id}
            onSelect={() => switchTo(d.id)}
            className={cn(d.id === current?.id && "bg-sky-wash")}
          >
            <Icon icon={DatabaseIcon} />
            <span className="truncate">{d.name}</span>
            {hasUnsavedDesign(d.id) && (
              <span
                className="pn-table-head shrink-0 text-peach-ink"
                title="Has an unsaved schema design"
              >
                draft
              </span>
            )}
            <span className="ml-auto font-mono text-[0.6875rem] text-ink-muted">
              {formatBytes(d.sizeBytes)}
            </span>
          </DropdownMenuItem>
        ))}
        {dbs.data?.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-ink-muted">Nothing saved yet</p>
        )}
        {blankDesign && (
          <DropdownMenuItem
            onSelect={blankDesign.onSelect}
            className={cn(blankDesign.active && "bg-sky-wash")}
          >
            <Icon icon={PencilRulerIcon} /> Blank design
            {hasUnsavedDesign(BLANK_DESIGN) && (
              <span className="pn-table-head ml-auto text-peach-ink">draft</span>
            )}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openDialog({ kind: "newDatabase" })}>
          <Icon icon={PlusSignIcon} /> New empty database
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <label className="cursor-pointer">
            <Icon icon={FolderOpenIcon} /> Open a file…
            <input
              type="file"
              accept={DB_FILE_ACCEPT}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void actions.openFile(file);
                e.target.value = "";
              }}
            />
          </label>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void actions.createSample()}>
          <Icon icon={SparklesIcon} /> Create sample database
        </DropdownMenuItem>
        {current && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="pn-eyebrow text-ink-muted">
              {current.name}
            </DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => void actions.download(current)}>
              <Icon icon={Download01Icon} /> Download .sqlite
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void actions.downloadDump(current)}>
              <Icon icon={FileScriptIcon} /> Download SQL dump
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                openDialog({ kind: "renameDatabase", dbId: current.id, name: current.name })
              }
            >
              <Icon icon={PencilEdit01Icon} /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => openDialog({ kind: "deleteDatabase", db: current })}
            >
              <Icon icon={Delete02Icon} /> Delete from browser
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
