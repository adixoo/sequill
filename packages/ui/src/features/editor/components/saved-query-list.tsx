import { useState, type KeyboardEvent, type ReactNode } from "react";
import {
  ChevronDown,
  Folder,
  FolderOpen,
  GripVertical,
  MoreHorizontal,
  Pencil,
  SquareTerminal,
  Trash,
} from "@sequill/ui/components/atoms/icons.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { FOCUS_OUTLINE, ROW_ACTION_REVEAL } from "@sequill/ui/constants/classes.ts";
import { useSavedQueryActions } from "@sequill/ui/hooks/use-saved-queries.ts";
import { useSortableRows } from "@sequill/ui/hooks/use-sortable-rows.ts";
import { useDialogs } from "@sequill/ui/store/dialogs.ts";
import { useSavedQueries } from "@sequill/ui/store/saved-queries.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import type { QueryRow, SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import {
  folderAt,
  moveFolder,
  moveQuery,
  queryRows,
} from "@sequill/ui/utils/data/saved-queries.ts";
import { cn } from "@sequill/ui/utils/index.ts";

const ROW = cn(
  "flex h-8 w-full items-center gap-2 rounded-xs pr-9 text-left text-sm hover:bg-active focus-visible:bg-active",
  FOCUS_OUTLINE,
);

/** The ⋯ button at the end of a sidebar row, with its menu. */
export function RowMenu({ name, children }: { name: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Actions for ${name}`}
          className={cn(
            "absolute top-1 right-1 size-6 rounded-xs text-ink-muted",
            ROW_ACTION_REVEAL,
          )}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function QueryItem({
  query,
  nested,
  onNavigate,
}: {
  query: SavedQuery;
  /** Shown inside a folder. */
  nested: boolean;
  onNavigate?(): void;
}) {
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
    <>
      <button
        type="button"
        onClick={open}
        title={query.sql}
        className={cn(
          ROW,
          nested ? "pl-12" : "pl-7",
          active ? "bg-lilac-wash font-medium text-ink" : "text-ink-soft",
        )}
        aria-current={active ? "page" : undefined}
      >
        <SquareTerminal
          className={cn("size-3.5 shrink-0", active ? "text-lilac-ink" : "text-ink-muted")}
        />
        <span className="truncate">{query.name}</span>
      </button>
      <RowMenu name={query.name}>
        <DropdownMenuItem onSelect={open}>
          <SquareTerminal /> Open
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => openDialog({ kind: "renameSavedQuery", id: query.id, name: query.name })}
        >
          <Pencil /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => actions.remove(query.id)}>
          <Trash /> Delete
        </DropdownMenuItem>
      </RowMenu>
    </>
  );
}

function FolderItem({
  row: { folder, count },
  open,
  dropTarget,
  onToggle,
}: {
  row: Extract<QueryRow, { kind: "folder" }>;
  open: boolean;
  /** A dragged query would land in it. */
  dropTarget: boolean;
  onToggle(): void;
}) {
  const openDialog = useDialogs((s) => s.open);
  const actions = useSavedQueryActions();
  const Icon = open ? FolderOpen : Folder;
  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(ROW, "pl-7 text-ink-soft", dropTarget && "bg-lilac-wash text-ink")}
      >
        <ChevronDown
          className={cn(
            "-mr-1 size-3 shrink-0 text-ink-muted transition-transform duration-150",
            !open && "-rotate-90",
          )}
        />
        <Icon className="size-3.5 shrink-0 text-ink-muted" />
        <span className="truncate">{folder.name}</span>
        <span className="q-num ml-auto font-mono text-[0.6875rem] text-ink-muted">{count}</span>
      </button>
      <RowMenu name={folder.name}>
        <DropdownMenuItem
          onSelect={() =>
            openDialog({ kind: "renameQueryFolder", id: folder.id, name: folder.name })
          }
        >
          <Pencil /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => actions.removeFolder(folder.id)}>
          <Trash /> Delete folder
        </DropdownMenuItem>
      </RowMenu>
    </>
  );
}

/** The `<li>` rows of the sidebar's saved queries, which people drag into order and into folders. */
export function SavedQueryList({ onNavigate }: { onNavigate?(): void }) {
  const queries = useSavedQueries((s) => s.queries);
  const folders = useSavedQueries((s) => s.folders);
  const arrange = useSavedQueries((s) => s.arrange);
  const openQuery = useWorkspace((s) => s.openQuery);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const rows = queryRows(queries, folders, closed);

  const setOpen = (id: string, open: boolean) => {
    const next = new Set(closed);
    if (open) next.delete(id);
    else next.add(id);
    setClosed(next);
  };

  const { handleProps, offsetOf, dragged, target } = useSortableRows(rows.length, (from, to) => {
    const row = rows[from];
    if (row.kind === "query") {
      const folderId = folderAt(rows, from, to);
      if (folderId) setOpen(folderId, true); // or the query would vanish into it
      arrange({ queries: moveQuery(queries, folders, rows, from, to) });
      return;
    }
    const above = rows.filter((_, i) => i !== from).slice(0, to);
    const index = above.filter((r) => r.kind === "folder").length;
    arrange({ folders: moveFolder(folders, row.folder.id, index) });
  });
  const dropFolder =
    dragged !== null && target !== null && rows[dragged]?.kind === "query"
      ? folderAt(rows, dragged, target)
      : null;

  /** A folder steps over the next folder and its queries, not over one line. */
  const onFolderKeyDown = (e: KeyboardEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    const order = rows.flatMap((r) => (r.kind === "folder" ? [r.folder.id] : []));
    const index = order.indexOf(id) + (e.key === "ArrowUp" ? -1 : 1);
    arrange({ folders: moveFolder(folders, id, index) });
    const handle = e.currentTarget;
    requestAnimationFrame(() => handle.focus());
  };

  if (rows.length === 0) {
    return (
      <li className="px-7 py-1 text-sm text-ink-muted">
        No saved queries yet.{" "}
        <Button
          variant="link"
          size="xs"
          className="h-auto p-0 text-sm text-sky-ink"
          onClick={() => {
            openQuery();
            onNavigate?.();
          }}
        >
          New query
        </Button>
      </li>
    );
  }
  return rows.map((row, i) => {
    const { id, name } = row.kind === "folder" ? row.folder : row.query;
    const offset = offsetOf(i);
    const handle = handleProps(i);
    return (
      <li
        key={id}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        className={cn(
          "group/row relative",
          // Only while dragging: on drop the rows are already where they belong.
          dragged !== null &&
            (dragged === i
              ? "z-10 rounded-xs bg-active shadow-md"
              : "transition-transform duration-150 motion-reduce:transition-none"),
        )}
      >
        {rows.length > 1 && (
          <button
            type="button"
            {...handle}
            onKeyDown={(e) =>
              row.kind === "folder" &&
              dragged === null &&
              (e.key === "ArrowUp" || e.key === "ArrowDown")
                ? onFolderKeyDown(e, id)
                : handle.onKeyDown(e)
            }
            aria-label={`Move ${row.kind} ${name}`}
            title="Drag, or press the arrow keys, to move"
            className={cn(
              "absolute top-0 left-0 z-10 flex h-8 w-6 cursor-grab touch-none items-center justify-center rounded-xs text-ink-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
              dragged === i ? "cursor-grabbing text-ink" : ROW_ACTION_REVEAL,
            )}
          >
            <GripVertical className="size-3.5" aria-hidden />
          </button>
        )}
        {row.kind === "folder" ? (
          <FolderItem
            row={row}
            open={!closed.has(id)}
            dropTarget={dropFolder === id}
            onToggle={() => setOpen(id, closed.has(id))}
          />
        ) : (
          <QueryItem query={row.query} nested={row.folderId !== null} onNavigate={onNavigate} />
        )}
      </li>
    );
  });
}
