import { storedAtCapitalized } from "@sequill/ui/lib/app-config.ts";
import {
  Bookmark,
  ChevronDown,
  Eye,
  FileCode,
  FolderOpen,
  ListTree,
  MoreHorizontal,
  Pencil,
  Plus,
  SquareTerminal,
  Table,
  TableProperties,
  Trash,
  Upload,
  Zap,
} from "@sequill/ui/components/atoms/icons.tsx";
import { useState, type ReactNode } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { DialectIcon } from "@sequill/ui/components/molecules/dialect-icon.tsx";
import { useDatabases, useTableCount } from "@sequill/ui/hooks/use-db.ts";
import { useDbActions } from "@sequill/ui/hooks/use-db-actions.ts";
import { useSavedQueryActions } from "@sequill/ui/hooks/use-saved-queries.ts";
import { formatBytes, formatCount } from "@sequill/ui/utils/data/format.ts";
import type { SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import type { Schema, SchemaObject, RelationInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { useDialogs } from "@sequill/ui/store/dialogs.ts";
import { useSavedQueries } from "@sequill/ui/store/saved-queries.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import { FOCUS_OUTLINE, ROW_ACTION_REVEAL } from "@sequill/ui/constants/classes.ts";
import { cn } from "@sequill/ui/utils/index.ts";

function Group({
  title,
  count,
  icon,
  action,
  children,
}: {
  title: string;
  count: number;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <div className="flex items-center gap-1 pr-1">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={cn(
            "flex h-8 flex-1 items-center gap-1.5 rounded-xs px-2 text-left focus-visible:bg-active",
            FOCUS_OUTLINE,
          )}
        >
          <ChevronDown
            className={cn(
              "size-3.5 text-ink-muted transition-transform duration-150",
              !open && "-rotate-90",
            )}
          />
          <span className="text-ink-muted">{icon}</span>
          <span className="q-label text-ink-muted">{title}</span>
          <span className="q-num ml-auto font-mono text-[0.6875rem] text-ink-muted">{count}</span>
        </button>
        {action}
      </div>
      {open && <ul className="flex flex-col pb-2">{children}</ul>}
    </section>
  );
}

function RelationItem({
  relation,
  dbId,
  onNavigate,
}: {
  relation: RelationInfo;
  dbId: string;
  onNavigate?(): void;
}) {
  const openTable = useWorkspace((s) => s.openTable);
  const active = useWorkspace((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.kind === "table" && tab.table === relation.name;
  });
  const openDialog = useDialogs((s) => s.open);
  const count = useTableCount(dbId, relation.name, relation.kind !== "virtual");
  const Icon = relation.kind === "view" ? Eye : Table;
  return (
    <li className="group/row relative">
      <button
        type="button"
        onClick={() => {
          openTable(relation.name, { mode: "data" });
          onNavigate?.();
        }}
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-xs pr-9 pl-7 text-left text-sm hover:bg-active focus-visible:bg-active",
          FOCUS_OUTLINE,
          active ? "bg-sky-wash font-medium text-ink" : "text-ink-soft",
        )}
        aria-current={active ? "page" : undefined}
      >
        <Icon className={cn("size-3.5 shrink-0", active ? "text-sky-ink" : "text-ink-muted")} />
        <span className="truncate">{relation.name}</span>
        {count.data !== undefined && (
          <span className="q-num ml-auto font-mono text-[0.6875rem] text-ink-muted">
            {formatCount(count.data)}
          </span>
        )}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Actions for ${relation.name}`}
            className={cn(
              "absolute top-1 right-1 size-6 rounded-xs text-ink-muted",
              ROW_ACTION_REVEAL,
            )}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuItem
            onSelect={() => {
              openTable(relation.name, { mode: "data" });
              onNavigate?.();
            }}
          >
            <Table /> Browse data
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              openTable(relation.name, { mode: "structure" });
              onNavigate?.();
            }}
          >
            <TableProperties /> Structure
          </DropdownMenuItem>
          {relation.kind === "table" && (
            <>
              <DropdownMenuItem
                onSelect={() => openDialog({ kind: "addColumn", table: relation.name })}
              >
                <Plus /> Add column
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => openDialog({ kind: "createIndex", table: relation.name })}
              >
                <ListTree /> Create index
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => openDialog({ kind: "import", table: relation.name })}
              >
                <Upload /> Import rows
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => openDialog({ kind: "renameTable", table: relation.name })}
              >
                <Pencil /> Rename
              </DropdownMenuItem>
            </>
          )}
          {relation.sql && (
            <DropdownMenuItem
              onSelect={() => openDialog({ kind: "ddl", title: relation.name, sql: relation.sql! })}
            >
              <FileCode /> Show SQL
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function SavedQueryItem({ query, onNavigate }: { query: SavedQuery; onNavigate?(): void }) {
  const openQuery = useWorkspace((s) => s.openQuery);
  const active = useWorkspace((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.kind === "query" && tab.savedId === query.id;
  });
  const openDialog = useDialogs((s) => s.open);
  const actions = useSavedQueryActions();
  const open = () => {
    openQuery(query.sql, { id: query.id, name: query.name });
    onNavigate?.();
  };
  return (
    <li className="group/row relative">
      <button
        type="button"
        onClick={open}
        title={query.sql}
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-xs pr-9 pl-7 text-left text-sm hover:bg-active focus-visible:bg-active",
          FOCUS_OUTLINE,
          active ? "bg-lilac-wash font-medium text-ink" : "text-ink-soft",
        )}
        aria-current={active ? "page" : undefined}
      >
        <SquareTerminal
          className={cn("size-3.5 shrink-0", active ? "text-lilac-ink" : "text-ink-muted")}
        />
        <span className="truncate">{query.name}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Actions for ${query.name}`}
            className={cn(
              "absolute top-1 right-1 size-6 rounded-xs text-ink-muted",
              ROW_ACTION_REVEAL,
            )}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuItem onSelect={open}>
            <SquareTerminal /> Open
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              openDialog({ kind: "renameSavedQuery", id: query.id, name: query.name })
            }
          >
            <Pencil /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => actions.remove(query.id)}>
            <Trash /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function ObjectItem({ object, icon }: { object: SchemaObject; icon: ReactNode }) {
  const openDialog = useDialogs((s) => s.open);
  return (
    <li>
      <button
        type="button"
        disabled={!object.sql}
        onClick={() =>
          object.sql && openDialog({ kind: "ddl", title: object.name, sql: object.sql })
        }
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-xs pr-2 pl-7 text-left text-sm text-ink-soft hover:bg-active focus-visible:bg-active",
          FOCUS_OUTLINE,
        )}
      >
        <span className="text-ink-muted">{icon}</span>
        <span className="truncate">{object.name}</span>
        <span className="ml-auto truncate font-mono text-[0.6875rem] text-ink-muted">
          {object.table}
        </span>
      </button>
    </li>
  );
}

/** The sidebar with no database open: make or open one, or pick one saved on this computer. */
function NoDatabaseList({ onNavigate }: { onNavigate?(): void }) {
  const dbs = useDatabases();
  const databases = dbs.data?.filter((d) => !d.dialect) ?? [];
  const setDb = useWorkspace((s) => s.setDb);
  const openDialog = useDialogs((s) => s.open);
  const actions = useDbActions();
  return (
    <>
      <div className="mb-1.5 grid grid-cols-2 gap-1.5 border-b-2 border-hairline px-0.5 pt-0.5 pb-2">
        <Button
          variant="secondary"
          onClick={() => {
            openDialog({ kind: "newDatabase" });
            onNavigate?.();
          }}
        >
          <Plus /> New database
        </Button>
        <Button variant="outline" onClick={() => void actions.pickFile()}>
          <FolderOpen /> Open file
        </Button>
      </div>
      <p className="px-2 pt-1 pb-2 text-sm text-ink-soft">
        {databases.length > 0
          ? "No database is open. Pick one below, or start a new one."
          : "No database is open yet."}
      </p>
      {!dbs.isLoading && (
        <Group
          title={storedAtCapitalized()}
          count={databases.length}
          icon={<DialectIcon dialect="sqlite" className="size-3.5" />}
        >
          {databases.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                title={d.path ?? undefined}
                onClick={() => {
                  setDb(d.id);
                  onNavigate?.();
                }}
                className={cn(
                  "flex h-8 w-full items-center gap-2 rounded-xs pr-2 pl-7 text-left text-sm text-ink-soft hover:bg-active hover:text-ink focus-visible:bg-active",
                  FOCUS_OUTLINE,
                )}
              >
                <span className="truncate">{d.name}</span>
                <span className="ml-auto shrink-0 font-mono text-[0.6875rem] text-ink-muted">
                  {formatBytes(d.sizeBytes)}
                </span>
              </button>
            </li>
          ))}
          {databases.length === 0 && (
            <li className="px-7 py-1 text-sm text-ink-muted">
              Nothing saved yet.{" "}
              <Button
                variant="link"
                size="xs"
                className="h-auto p-0 text-sm text-sky-ink"
                onClick={() => void actions.createSample()}
              >
                Try the sample
              </Button>
            </li>
          )}
        </Group>
      )}
    </>
  );
}

interface SidebarProps {
  dbId: string | null;
  schema: Schema | undefined;
  /** Called after navigation (closes the mobile sheet). */
  onNavigate?(): void;
  className?: string;
}

export function Sidebar({ dbId, schema, onNavigate, className }: SidebarProps) {
  const openQuery = useWorkspace((s) => s.openQuery);
  const openDialog = useDialogs((s) => s.open);
  const savedQueries = useSavedQueries((s) => s.queries);

  return (
    <nav aria-label="Database" className={cn("flex h-full min-h-0 flex-col bg-surface", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {dbId && (
          <div className="mb-1.5 grid grid-cols-2 gap-1.5 border-b-2 border-hairline px-0.5 pt-0.5 pb-2">
            <Button
              variant="secondary"
              onClick={() => {
                openQuery();
                onNavigate?.();
              }}
            >
              <SquareTerminal /> New query
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                openDialog({ kind: "createTable" });
                onNavigate?.();
              }}
            >
              <Plus /> New table
            </Button>
          </div>
        )}
        {!dbId && <NoDatabaseList onNavigate={onNavigate} />}
        {dbId && schema && (
          <>
            <Group
              title="Tables"
              count={schema.tables.length}
              icon={<Table className="size-3.5" />}
              action={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="New table"
                  onClick={() => openDialog({ kind: "createTable" })}
                >
                  <Plus />
                </Button>
              }
            >
              {schema.tables.map((t) => (
                <RelationItem key={t.name} relation={t} dbId={dbId} onNavigate={onNavigate} />
              ))}
              {schema.tables.length === 0 && (
                <li className="px-7 py-1 text-sm text-ink-muted">
                  No tables yet.{" "}
                  <Button
                    variant="link"
                    size="xs"
                    className="h-auto p-0 text-sm text-sky-ink"
                    onClick={() => openDialog({ kind: "createTable" })}
                  >
                    Create one
                  </Button>
                </li>
              )}
            </Group>
            {schema.views.length > 0 && (
              <Group title="Views" count={schema.views.length} icon={<Eye className="size-3.5" />}>
                {schema.views.map((v) => (
                  <RelationItem key={v.name} relation={v} dbId={dbId} onNavigate={onNavigate} />
                ))}
              </Group>
            )}
            {savedQueries.length > 0 && (
              <Group
                title="Saved queries"
                count={savedQueries.length}
                icon={<Bookmark className="size-3.5" />}
              >
                {savedQueries.map((q) => (
                  <SavedQueryItem key={q.id} query={q} onNavigate={onNavigate} />
                ))}
              </Group>
            )}
            {schema.indexes.length > 0 && (
              <Group
                title="Indexes"
                count={schema.indexes.length}
                icon={<ListTree className="size-3.5" />}
              >
                {schema.indexes.map((o) => (
                  <ObjectItem key={o.name} object={o} icon={<ListTree className="size-3.5" />} />
                ))}
              </Group>
            )}
            {schema.triggers.length > 0 && (
              <Group
                title="Triggers"
                count={schema.triggers.length}
                icon={<Zap className="size-3.5" />}
              >
                {schema.triggers.map((o) => (
                  <ObjectItem key={o.name} object={o} icon={<Zap className="size-3.5" />} />
                ))}
              </Group>
            )}
          </>
        )}
      </div>
    </nav>
  );
}
