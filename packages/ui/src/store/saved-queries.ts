/**
 * Saved SQL queries, shared by every database. They live in the catalog next to the
 * databases, so an assistant can read and edit them over MCP too.
 */
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { create } from "zustand";
import { STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import { normalizeSavedQueries } from "@sequill/ui/utils/data/saved-queries.ts";
import type { SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import { getBackend, onBackend } from "@sequill/ui/lib/backend.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { readJson, removeKey } from "@sequill/ui/lib/storage.ts";
import { newId } from "@sequill/ui/utils/index.ts";

interface SavedQueriesState {
  queries: SavedQuery[];
  /** Saves a new query and returns it. */
  add(name: string, sql: string): SavedQuery;
  /** Replaces a saved query's SQL (Save on a tab that's already saved). */
  update(id: string, sql: string): void;
  rename(id: string, name: string): void;
  /** Removes a saved query and returns it, so the caller can offer an undo. */
  remove(id: string): SavedQuery | undefined;
  /** Puts a removed query back. */
  restore(query: SavedQuery): void;
  /** Reads the list again (after an assistant changed it). */
  reload(): Promise<void>;
}

/** Queries this window kept in its own storage before saved queries moved to the catalog. */
function loadLocal(): SavedQuery[] {
  return normalizeSavedQueries(readJson<unknown>(STORAGE_KEYS.savedQueries, []), newId);
}

const newestFirst = (queries: SavedQuery[]) =>
  [...queries].sort((a, b) => b.updatedAt - a.updatedAt);

/** Stores one change in the catalog; a failure is shown rather than lost. */
function persist(change: Promise<unknown>): void {
  change.catch((error) => toast.error(`The saved query wasn't stored: ${errorMessage(error)}`));
}

export const useSavedQueries = create<SavedQueriesState>()((set, get) => {
  const commit = (queries: SavedQuery[]) => set({ queries: newestFirst(queries) });
  const upsert = (query: SavedQuery) => {
    commit([query, ...get().queries.filter((q) => q.id !== query.id)]);
    persist(getBackend().savedQueries.upsert(query));
  };
  const edit = (id: string, patch: Partial<SavedQuery>) => {
    const query = get().queries.find((q) => q.id === id);
    if (query) upsert({ ...query, ...patch });
  };

  return {
    queries: [],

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

    async reload() {
      try {
        set({ queries: newestFirst(await getBackend().savedQueries.list()) });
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
