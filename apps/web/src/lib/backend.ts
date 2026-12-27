/**
 * The web app's backend for the shared UI: SQLite in a worker (WASM, files in the browser's
 * private storage), saved queries and designs in localStorage, downloads through the browser.
 * It has none of the optional parts (dialects, assistants, export folder), so the UI hides them.
 */
import type { Backend } from "@sequill/ui/types/lib/backend.ts";
import type { SqliteApi } from "@sequill/ui/types/lib/sqlite/client.ts";
import type { DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { DB_EXTENSION_RE, DB_FILE_ACCEPT, STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import {
  DESIGN_PREFIX,
  localDesigns,
  localQueryFolders,
  localSavedQueries,
  QUERY_FOLDER_PREFIX,
  SAVED_QUERY_PREFIX,
  type LocalDesigns,
} from "@/lib/local-catalog";
import { bootSqlite, getSqlite } from "@/lib/sqlite/client";

/** Name of the database a design made without a database (an earlier version allowed it) moves into. */
const ORPHAN_DESIGN_NAME = "Unsaved design";
const BLANK_DESIGN_KEY = "blank";

/** Entries whose change in another window is reported. */
const CATALOG_PREFIXES = [DESIGN_PREFIX, SAVED_QUERY_PREFIX, QUERY_FOLDER_PREFIX];

const MIME_TYPES: Record<string, string> = {
  sqlite: "application/vnd.sqlite3",
  sql: "application/sql",
  csv: "text/csv",
  json: "application/json",
};

/** The worker's calls as the shared UI's `SqliteApi`; the worker starts when the first one is made. */
const sqlite: SqliteApi = {
  listDatabases: () => getSqlite().listDatabases(),
  createDatabase: (name, seedSql) => getSqlite().createDatabase(name, seedSql),
  exportDatabase: (id) => getSqlite().exportDatabase(id),
  renameDatabase: (id, name) => getSqlite().renameDatabase(id, name),
  async deleteDatabase(id) {
    await getSqlite().deleteDatabase(id);
    // Its unsaved design goes with it.
    designs.discard(id);
  },
  open: (id) => getSqlite().open(id),
  schema: (id) => getSqlite().schema(id),
  count: (id, sql, params) => getSqlite().count(id, sql, params),
  query: (id, sql, params, limit) => getSqlite().query(id, sql, params, limit),
  execScript: (id, sql, rowLimit) => getSqlite().execScript(id, sql, rowLimit),
  explainScript: (id, sql) => getSqlite().explainScript(id, sql),
  transaction: (id, statements) => getSqlite().transaction(id, statements),
  previewDesign: (id, statements) => getSqlite().previewDesign(id, statements),
  applyDesign: (id, statements, base) => getSqlite().applyDesign(id, statements, base),
  insertMany: (id, sql, rows) => getSqlite().insertMany(id, sql, rows),
  dump: (id) => getSqlite().dump(id),
};

/** localStorage, looked up when used: this module is also loaded on the server, which prerenders the pages. */
const storage: Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem"> = {
  get length() {
    return localStorage.length;
  },
  key: (index) => localStorage.key(index),
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

const designs: LocalDesigns = localDesigns(storage);

/**
 * Earlier versions let people design a schema without a database ("blank"). The designer now
 * needs a database, so an unsaved blank design moves into a new one, named ORPHAN_DESIGN_NAME,
 * instead of being left where nothing shows it. When that fails, the UI moves the design to the
 * key "blank" of this backend, so the next start looks there too.
 */
async function moveBlankDesign(): Promise<void> {
  const legacyKey = STORAGE_KEYS.visDraft + BLANK_DESIGN_KEY;
  const legacy = storage.getItem(legacyKey);
  const stored = (await designs.list()).find((d) => d.key === BLANK_DESIGN_KEY);
  if (legacy === null && !stored) return;
  const { isDraftEmpty, normalizeDraft } = await import("@sequill/ui/features/vis/lib/model.ts");
  let draft;
  try {
    draft = normalizeDraft(legacy === null ? stored?.draft : JSON.parse(legacy));
  } catch {
    return; // not a design; the UI clears it
  }
  if (!Array.isArray(draft.tables) || isDraftEmpty(draft)) return; // the UI clears it
  const info = await sqlite.createDatabase(ORPHAN_DESIGN_NAME);
  try {
    // Where its tables were placed, and their colors.
    for (const prefix of [STORAGE_KEYS.visLayout, STORAGE_KEYS.visColors]) {
      const value = storage.getItem(prefix + BLANK_DESIGN_KEY);
      if (value !== null) storage.setItem(prefix + info.id, value);
    }
    await designs.save(info.id, draft, 0);
  } catch (error) {
    // Without its design the new database is only clutter, and the next start would add another.
    await sqlite.deleteDatabase(info.id);
    throw error;
  }
  if (legacy === null) designs.discard(BLANK_DESIGN_KEY);
  else storage.removeItem(legacyKey);
}

async function importCopy(file: File): Promise<DbInfo> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return getSqlite().importDatabase(file.name.replace(DB_EXTENSION_RE, "") || file.name, bytes);
}

/** Hands `bytes` to the browser as a download. */
function download(fileName: string, bytes: Uint8Array): void {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const url = URL.createObjectURL(
    new Blob([bytes as BlobPart], { type: MIME_TYPES[extension] ?? "application/octet-stream" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const webBackend: Backend = {
  sqlite,
  boot: bootSqlite,
  savedQueries: localSavedQueries(storage),
  queryFolders: localQueryFolders(storage),
  designs: {
    async list() {
      try {
        await moveBlankDesign();
      } catch (error) {
        // The design stays in its old place, which the UI then moves under the key "blank".
        console.error("The unsaved blank design could not be moved into a database", error);
      }
      return designs.list();
    },
    save: designs.save,
  },
  // Another window saved a query or a design ("storage" fires only in the other windows; a null
  // key means everything was cleared). The databases themselves are held by one window at a time.
  watchChanges(listener) {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === null || CATALOG_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        listener({ catalog: true, database: null });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
  async saveFile(fileName, bytes) {
    download(fileName, bytes);
    return {};
  },
  files: {
    importCopy,
    hint: () => `Use "Open a file…" to add a copy of it here. Accepted files: ${DB_FILE_ACCEPT}.`,
  },
};
