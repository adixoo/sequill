/**
 * Saved SQL queries, shared by every database. They live in the catalog next to the
 * databases, so an assistant can read and edit them over MCP too.
 */
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { create } from "zustand";
import { STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import { normalizeSavedQueries } from "@sequill/ui/utils/data/saved-queries.ts";
import type { QueryFolder, SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import { getBackend, onBackend } from "@sequill/ui/lib/backend.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { readJson, removeKey } from "@sequill/ui/lib/storage.ts";
import { newId } from "@sequill/ui/utils/index.ts";

interface SavedQueriesState {
  queries: SavedQuery[];
  folders: QueryFolder[];
  /** Saves a new query and returns it. */
  add(name: string, sql: string): SavedQuery;
  /** Replaces a saved query's SQL (Save on a tab that's already saved). */
  update(id: string, sql: string): void;
  rename(id: string, name: string): void;
  /** Removes a saved query and returns it, so the caller can offer an undo. */
  remove(id: string): SavedQuery | undefined;
  /** Puts a removed query back. */
  restore(query: SavedQuery): void;
  /** Stores queries and folders that moved. */
  arrange(changed: { queries?: SavedQuery[]; folders?: QueryFolder[] }): void;
  addFolder(name: string): void;
  renameFolder(id: string, name: string): void;
  /** Removes a folder, keeping its queries; returns both as they were, so the caller can offer an undo. */
  removeFolder(id: string): { folder: QueryFolder; queries: SavedQuery[] } | undefined;
  /** Puts a removed folder back, with the queries it held. */
  restoreFolder(removed: { folder: QueryFolder; queries: SavedQuery[] }): void;
  /** Reads the list again (after an assistant changed it). */
  reload(): Promise<void>;
}

/** Queries this window kept in its own storage before saved queries moved to the catalog. */
function loadLocal(): SavedQuery[] {
  return normalizeSavedQueries(readJson<unknown>(STORAGE_KEYS.savedQueries, []), newId);
}

const newestFirst = (queries: SavedQuery[]) =>
  [...queries].sort((a, b) => b.updatedAt - a.updatedAt);

/** Stores a change in the catalog; a failure is shown rather than lost. */
function persist(change: Promise<unknown>, what = "saved query"): void {
  change.catch((error) => toast.error(`The ${what} wasn't stored: ${errorMessage(error)}`));
}

/** `list` with the items of `changed` added, or replacing the ones with their id. */
function merge<T extends { id: string }>(list: T[], changed: T[]): T[] {
  const ids = new Set(changed.map((item) => item.id));
  return [...changed, ...list.filter((item) => !ids.has(item.id))];
}

export const useSavedQueries = create<SavedQueriesState>()((set, get) => {
  const commit = (queries: SavedQuery[]) => set({ queries: newestFirst(queries) });
  const upsert = (query: SavedQuery) => {
    commit(merge(get().queries, [query]));
    persist(getBackend().savedQueries.upsert(query));
  };
  const edit = (id: string, patch: Partial<SavedQuery>) => {
    const query = get().queries.find((q) => q.id === id);
    if (query) upsert({ ...query, ...patch });
  };
  const upsertFolder = (folder: QueryFolder) => {
    set({ folders: merge(get().folders, [folder]) });
    persist(getBackend().queryFolders.upsert(folder), "folder");
  };

  return {
    queries: [],
    folders: [],

    add(name, sql) {
      const query: SavedQuery = { id: newId(), name: name.trim(), sql, updatedAt: Date.now() };
      upsert(query);
      return query;
    },

    update(id, sql) {
      edit(id, { sql, updatedAt: Date.now() });
    },

    rename(id, name) {
      edit(id, { name: name.trim() });
    },

    remove(id) {
      const query = get().queries.find((q) => q.id === id);
      commit(get().queries.filter((q) => q.id !== id));
      persist(getBackend().savedQueries.remove(id));
      return query;
    },

    restore(query) {
      upsert(query);
    },

    arrange({ queries = [], folders = [] }) {
      if (queries.length + folders.length === 0) return;
      commit(merge(get().queries, queries));
      set({ folders: merge(get().folders, folders) });
      persist(
        Promise.all([
          ...queries.map((q) => getBackend().savedQueries.upsert(q)),
          ...folders.map((f) => getBackend().queryFolders.upsert(f)),
        ]),
        "new order",
      );
    },

    addFolder(name) {
      const last = Math.max(-1, ...get().folders.map((f) => f.position));
      upsertFolder({ id: newId(), name: name.trim(), position: last + 1 });
    },

    renameFolder(id, name) {
      const folder = get().folders.find((f) => f.id === id);
      if (folder) upsertFolder({ ...folder, name: name.trim() });
    },

    removeFolder(id) {
      const folder = get().folders.find((f) => f.id === id);
      if (!folder) return undefined;
      const queries = get().queries.filter((q) => q.folderId === id);
      set({ folders: get().folders.filter((f) => f.id !== id) });
      commit(
        merge(
          get().queries,
          queries.map((q) => ({ ...q, folderId: null, position: null })),
        ),
      );
      persist(getBackend().queryFolders.remove(id), "change");
      return { folder, queries };
    },

    restoreFolder({ folder, queries }) {
      upsertFolder(folder);
      // Only their place: a query may have been edited or deleted since.
      const places = new Map(queries.map((q) => [q.id, q]));
      get().arrange({
        queries: get().queries.flatMap((q) => {
          const was = places.get(q.id);
          return was ? [{ ...q, folderId: was.folderId, position: was.position }] : [];
        }),
      });
    },

    async reload() {
      try {
        const [queries, folders] = await Promise.all([
          getBackend().savedQueries.list(),
          getBackend().queryFolders.list(),
        ]);
        set({ queries: newestFirst(queries), folders });
      } catch (error) {
        toast.error(`Saved queries couldn't be loaded: ${errorMessage(error)}`);
      }
    },
  };
});

/**
 * Loads the shared list, first moving over any queries this window kept in its
 * own storage before saved queries moved to the catalog.
 */
async function loadShared(): Promise<void> {
  const local = loadLocal();
  if (local.length > 0) {
    try {
      const shared = await getBackend().savedQueries.list();
      const known = new Map(shared.map((q) => [q.id, q.updatedAt]));
      await Promise.all(
        local
          // One the list already has is only newer if a window still ran the older version.
          .filter((q) => q.updatedAt > (known.get(q.id) ?? -Infinity))
          .map((q) => getBackend().savedQueries.upsert(q)),
      );
      removeKey(STORAGE_KEYS.savedQueries);
    } catch (error) {
      toast.error(`Saved queries couldn't be moved: ${errorMessage(error)}`);
    }
  }
  await useSavedQueries.getState().reload();
}

onBackend(() => void loadShared());
