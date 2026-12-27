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

// localStorage is only touched inside the methods: this module is also loaded on the server,
// which prerenders the pages.

const keysWith = (prefix: string): string[] =>
  Object.keys(localStorage).filter((key) => key.startsWith(prefix));

/** The parsed JSON under `key`; null when absent or damaged (one bad entry hides nothing else). */
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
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
export const savedQueries: Backend["savedQueries"] = {
  async list() {
    return keysWith(SAVED_QUERY_PREFIX)
      .map((key) => read(key))
      .filter(isSavedQuery)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async upsert(query) {
    localStorage.setItem(SAVED_QUERY_PREFIX + query.id, JSON.stringify(query));
  },
  async remove(id) {
    const key = SAVED_QUERY_PREFIX + id;
    const had = localStorage.getItem(key) !== null;
    localStorage.removeItem(key);
    return had;
  },
};

export const queryFolders: Backend["queryFolders"] = {
  async list() {
    return keysWith(QUERY_FOLDER_PREFIX)
      .map((key) => read(key))
      .filter(isQueryFolder)
      .sort((a, b) => a.position - b.position);
  },
  async upsert(folder) {
    localStorage.setItem(QUERY_FOLDER_PREFIX + folder.id, JSON.stringify(folder));
  },
  async remove(id) {
    for (const query of await savedQueries.list()) {
      if (query.folderId === id)
        await savedQueries.upsert({ ...query, folderId: null, position: null });
    }
    const key = QUERY_FOLDER_PREFIX + id;
    const had = localStorage.getItem(key) !== null;
    localStorage.removeItem(key);
    return had;
  },
};

interface StoredEntry {
  draft: unknown;
  version: number;
}

const isEntry = (v: unknown): v is StoredEntry =>
  typeof v === "object" && v !== null && typeof (v as StoredEntry).version === "number";

const entry = (key: string): StoredEntry | null => {
  const value = read(DESIGN_PREFIX + key);
  return isEntry(value) ? value : null;
};

export const designs = {
  async list() {
    return keysWith(DESIGN_PREFIX).flatMap((storageKey): StoredDesign[] => {
      const key = storageKey.slice(DESIGN_PREFIX.length);
      const stored = entry(key);
      return stored ? [{ key, ...stored }] : [];
    });
  },
  async save(key, draft, version) {
    const current = entry(key)?.version ?? 0;
    // Someone saved first (another window): nothing is written, the caller reloads.
    if (version !== current) return null;
    localStorage.setItem(DESIGN_PREFIX + key, JSON.stringify({ draft, version: current + 1 }));
    return current + 1;
  },
  /** Drops the design of a database that was deleted. */
  discard(key: string) {
    localStorage.removeItem(DESIGN_PREFIX + key);
  },
} satisfies Backend["designs"] & { discard(key: string): void };
