/** Saved SQL queries: the stored shape and the pure helpers around it. */

import type {
  QueryFolder,
  QueryRow,
  SavedQuery,
} from "@sequill/ui/types/utils/data/saved-queries.ts";

/** Longest name suggested from a query's first line. */
const SUGGESTED_NAME_LENGTH = 48;

/**
 * Reads whatever localStorage held into valid saved queries. Older versions stored
 * `{ name, sql }` without ids or times; those get an id and keep their order.
 */
export function normalizeSavedQueries(raw: unknown, makeId: () => string): SavedQuery[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedQuery[] = [];
  raw.forEach((item, i) => {
    if (!item || typeof item !== "object") return;
    const { id, name, sql, updatedAt } = item as Partial<SavedQuery>;
    if (typeof sql !== "string" || !sql.trim()) return;
    out.push({
      id: typeof id === "string" && id ? id : makeId(),
      name: typeof name === "string" && name.trim() ? name.trim() : suggestQueryName(sql),
      sql,
      // Undated entries sort after dated ones, in their stored order.
      updatedAt: typeof updatedAt === "number" ? updatedAt : -i,
    });
  });
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** A name for a new saved query: its leading `--` comment, else its first line. */
export function suggestQueryName(sql: string): string {
  const first = sql.trim().split("\n")[0] ?? "";
  const name = first
    .replace(/^--\s*/, "")
    .trim()
    .slice(0, SUGGESTED_NAME_LENGTH);
  return name || "Untitled query";
}

/** Queries nobody placed yet come first, newest first; then the ones ordered by hand. */
const byPlace = (a: SavedQuery, b: SavedQuery) =>
  (a.position ?? -1) - (b.position ?? -1) || b.updatedAt - a.updatedAt;

function queriesIn(
  queries: SavedQuery[],
  folders: QueryFolder[],
  folderId: string | null,
): SavedQuery[] {
  const known = new Set(folders.map((f) => f.id));
  return queries
    .filter((q) => (q.folderId && known.has(q.folderId) ? q.folderId : null) === folderId)
    .sort(byPlace);
}

/**
 * The sidebar's lines from top to bottom: queries in no folder, then each folder followed by
 * its queries (left out while it is closed). That order makes a drop unambiguous: a query
 * belongs to the nearest folder above it.
 */
export function queryRows(
  queries: SavedQuery[],
  folders: QueryFolder[],
  closed: ReadonlySet<string>,
): QueryRow[] {
  const rows = (folderId: string | null) =>
    queriesIn(queries, folders, folderId).map((query): QueryRow => ({
      kind: "query",
      query,
      folderId,
    }));
  return [
    ...rows(null),
    ...[...folders]
      .sort((a, b) => a.position - b.position)
      .flatMap((folder): QueryRow[] => {
        const inside = rows(folder.id);
        return [
          { kind: "folder", folder, count: inside.length },
          ...(closed.has(folder.id) ? [] : inside),
        ];
      }),
  ];
}

/** The folder a query is in after moving from line `from` to line `to`; null: in none. */
export function folderAt(rows: QueryRow[], from: number, to: number): string | null {
  const above = rows.filter((_, i) => i !== from)[to - 1];
  if (!above) return null;
  return above.kind === "folder" ? above.folder.id : above.folderId;
}

/** `item` put at `index` of `list` (which doesn't hold it), numbered; only what changed. */
function place<T extends { position?: number | null }>(list: T[], item: T, index: number): T[] {
  return [...list.slice(0, index), item, ...list.slice(index)]
    .map((it, position) => ({ it, position }))
    .filter(({ it, position }) => it === item || it.position !== position)
    .map(({ it, position }) => ({ ...it, position }));
}

/** The queries that change when a query's line moves from `from` to `to`. */
export function moveQuery(
  queries: SavedQuery[],
  folders: QueryFolder[],
  rows: QueryRow[],
  from: number,
  to: number,
): SavedQuery[] {
  const row = rows[from];
  if (row?.kind !== "query") return [];
  const folderId = folderAt(rows, from, to);
  const siblings = queriesIn(queries, folders, folderId).filter((q) => q.id !== row.query.id);
  const above = rows.filter((_, i) => i !== from)[to - 1];
  const index =
    above?.kind === "query" ? siblings.findIndex((q) => q.id === above.query.id) + 1 : 0;
  return place(siblings, { ...row.query, folderId }, index);
}

/** The folders that change when folder `id` becomes number `index` (from 0). */
export function moveFolder(folders: QueryFolder[], id: string, index: number): QueryFolder[] {
  const sorted = [...folders].sort((a, b) => a.position - b.position);
  const folder = sorted.find((f) => f.id === id);
  if (!folder || index < 0 || index >= sorted.length || sorted[index] === folder) return [];
  return place(
    sorted.filter((f) => f !== folder),
    folder,
    index,
  );
}
