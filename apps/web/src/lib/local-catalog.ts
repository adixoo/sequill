/**
 * Saved queries and unsaved schema designs for the web app, kept in localStorage. The shared UI
 * moves anything it finds under the OLD keys (`sbe:saved-queries`, `sbe:vis-draft:<id>`) into the
 * backend and then DELETES those keys. So these entries must live under other keys: storing them
 * under the old ones would make that cleanup erase the data it just saved.
 *
 * Each query and each design has its own key, and all start with `sbe:` like every setting, so the
 * move from an old domain (site-move.ts) carries them over and merges them one by one.
 */
import type { Backend, StoredDesign } from "@sequill/ui/types/lib/backend.ts";
import type { QueryFolder, SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";

export const SAVED_QUERY_PREFIX = "sbe:saved-query:";
export const QUERY_FOLDER_PREFIX = "sbe:query-folder:";
export const DESIGN_PREFIX = "sbe:design:";

type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

/** Every key that starts with `prefix`, collected first so callers may change the store. */
function keysWith(store: Store, prefix: string): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys;
}

/** The parsed JSON under `key`; null when absent or damaged (one bad entry hides nothing else). */
function read(store: Store, key: string): unknown {
  try {
    const raw = store.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

const isSavedQuery = (v: unknown): v is SavedQuery =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as SavedQuery).id === "string" &&
  typeof (v as SavedQuery).name === "string" &&
  typeof (v as SavedQuery).sql === "string" &&
  typeof (v as SavedQuery).updatedAt === "number";

const isQueryFolder = (v: unknown): v is QueryFolder =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as QueryFolder).id === "string" &&
  typeof (v as QueryFolder).name === "string" &&
  typeof (v as QueryFolder).position === "number";

/**
 * Writes can fail (storage full or blocked) and then must throw: the UI only removes its own
 * copy of an old value after the backend accepted it, and shows the error otherwise.
 */
export function localSavedQueries(store: Store): Backend["savedQueries"] {
  return {
    async list() {
      return keysWith(store, SAVED_QUERY_PREFIX)
        .map((key) => read(store, key))
        .filter(isSavedQuery)
        .sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async upsert(query) {
      store.setItem(SAVED_QUERY_PREFIX + query.id, JSON.stringify(query));
    },
    async remove(id) {
      const key = SAVED_QUERY_PREFIX + id;
      const had = store.getItem(key) !== null;
      store.removeItem(key);
      return had;
    },
  };
}

export function localQueryFolders(store: Store): Backend["queryFolders"] {
  const queries = localSavedQueries(store);
  return {
    async list() {
      return keysWith(store, QUERY_FOLDER_PREFIX)
        .map((key) => read(store, key))
        .filter(isQueryFolder)
        .sort((a, b) => a.position - b.position);
    },
    async upsert(folder) {
      store.setItem(QUERY_FOLDER_PREFIX + folder.id, JSON.stringify(folder));
    },
    async remove(id) {
      for (const query of await queries.list()) {
        if (query.folderId === id)
          await queries.upsert({ ...query, folderId: null, position: null });
      }
      const key = QUERY_FOLDER_PREFIX + id;
      const had = store.getItem(key) !== null;
      store.removeItem(key);
      return had;
    },
  };
}

interface StoredEntry {
  draft: unknown;
  version: number;
}

const isEntry = (v: unknown): v is StoredEntry =>
  typeof v === "object" && v !== null && typeof (v as StoredEntry).version === "number";

export type LocalDesigns = Backend["designs"] & {
  /** Drops the design of a database that was deleted. */
  discard(key: string): void;
};

export function localDesigns(store: Store): LocalDesigns {
  const entry = (key: string): StoredEntry | null => {
    const value = read(store, DESIGN_PREFIX + key);
    return isEntry(value) ? value : null;
  };
  return {
    async list() {
      return keysWith(store, DESIGN_PREFIX).flatMap((storageKey): StoredDesign[] => {
        const key = storageKey.slice(DESIGN_PREFIX.length);
        const stored = entry(key);
        return stored ? [{ key, ...stored }] : [];
      });
    },
    async save(key, draft, version) {
      const current = entry(key)?.version ?? 0;
      // Someone saved first (another window): nothing is written, the caller reloads.
      if (version !== current) return null;
      store.setItem(DESIGN_PREFIX + key, JSON.stringify({ draft, version: current + 1 }));
      return current + 1;
    },
    discard(key) {
      store.removeItem(DESIGN_PREFIX + key);
    },
  };
}
