/** The SQLite API backed by the desktop app's native engine (Tauri commands in `src-tauri/src/commands.rs`). */
import { invoke as tauriInvoke, type InvokeArgs, type InvokeOptions } from "@tauri-apps/api/core";
import { listen, once } from "@tauri-apps/api/event";
import type { SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import type { ShowRequest, McpActivity, McpStatus } from "@sequill/ui/types/lib/mcp.ts";
import type { SqliteApi } from "@sequill/ui/types/lib/sqlite/client.ts";
import { decodeRows, encodeCell, encodeRow } from "./cell-codec";
import type { WireCell } from "@sequill/ui/types/lib/sqlite/cell-codec.ts";
import type { DbInfo, StatementResult, QueryResult } from "@sequill/ui/types/lib/sqlite/types.ts";
import type {
  DroppedDatabase,
  ExportSettings,
  ExternalChanges,
  StoredDesign,
} from "@sequill/ui/types/lib/sqlite/desktop.ts";

/** Matches `NAME_HEADER` in `src-tauri/src/commands.rs`. */
const NAME_HEADER = "x-sequill-name";
/** Matches `DIALECT_HEADER` in `src-tauri/src/commands.rs`. */
const DIALECT_HEADER = "x-sequill-dialect";
/** Matches `EXTERNAL_CHANGE_EVENT` in `src-tauri/src/watch.rs`. */
const EXTERNAL_CHANGE_EVENT = "sequill://external-change";
/** Matches `SHOW_EVENT` in `src-tauri/src/watch.rs`. */
const SHOW_EVENT = "sequill://show";
/** Match `DROP_MESSAGE` and `DROP_EVENT` in `src-tauri/src/file_drop.rs`. */
const DROP_MESSAGE = "sequill:open-dropped";
const DROP_EVENT = "sequill://dropped";

/** WebView2's bridge to the app (Windows), which can pass `File` objects along with a message. */
interface WebView2Bridge {
  postMessageWithAdditionalObjects?(message: string, objects: File[]): void;
}

/**
 * Calls a command. Tauri rejects with the command's error text (a string); it becomes an
 * Error here, so pages read `.message` like any other error.
 */
function invoke<T>(cmd: string, args?: InvokeArgs, options?: InvokeOptions): Promise<T> {
  return tauriInvoke<T>(cmd, args, options).catch((error: unknown) => {
    throw error instanceof Error ? error : new Error(String(error));
  });
}

type Wire<T extends QueryResult> = Omit<T, "rows"> & { rows: WireCell[][] };
const decodeResult = <T extends QueryResult>(result: Wire<T>): T =>
  ({ ...result, rows: decodeRows(result.rows) }) as T;

export const desktopSqlite: SqliteApi = {
  listDatabases: () => invoke("list_databases"),
  createDatabase: (name, seedSql) => invoke("create_database", { name, seedSql }),
  exportDatabase: async (id) =>
    new Uint8Array(await invoke<ArrayBuffer>("export_database", { id })),
  renameDatabase: (id, name) => invoke("rename_database", { id, name }),
  deleteDatabase: (id) => invoke("delete_database", { id }),
  open: (id) => invoke("open_database", { id }),
  schema: (id) => invoke("schema", { id }),
  count: (id, sql, params) => invoke("count", { id, sql, params: params.map(encodeCell) }),
  query: async (id, sql, params = [], limit) =>
    decodeResult(
      await invoke<Wire<QueryResult>>("query", { id, sql, params: params.map(encodeCell), limit }),
    ),
  execScript: async (id, sql, rowLimit) =>
    (await invoke<Wire<StatementResult>[]>("exec_script", { id, sql, rowLimit })).map(decodeResult),
  explainScript: async (id, sql) =>
    (await invoke<Wire<StatementResult>[]>("explain_script", { id, sql })).map(decodeResult),
  transaction: (id, statements) =>
    invoke("transaction", {
      id,
      statements: statements.map((s) => ({ sql: s.sql, params: s.params.map(encodeCell) })),
    }),
  previewDesign: (id, statements) => invoke("preview_design", { id, statements }),
  applyDesign: (id, statements, base) => invoke("apply_design", { id, statements, base }),
  insertMany: (id, sql, rows) => invoke("insert_many", { id, sql, rows: rows.map(encodeRow) }),
  dump: (id) => invoke("dump", { id }),
};

export async function bootDesktop(): Promise<string> {
  return invoke<string>("sqlite_version");
}

/**
 * Asks for a database file with the system's file picker and opens it where it is: changes
 * are saved to that file, and no copy is made. Null when the person cancels.
 */
export function openDatabaseFile(): Promise<DbInfo | null> {
  return invoke("open_database_file");
}

const webView2 = () => (window as { chrome?: { webview?: WebView2Bridge } }).chrome?.webview;

/** Whether a dropped file can be opened where it is: only WebView2 (Windows) can say where. */
export function canOpenDroppedFiles(): boolean {
  return Boolean(webView2()?.postMessageWithAdditionalObjects);
}

/**
 * Opens a dropped database file where it is, as `openDatabaseFile` does: the app learns its
 * path from WebView2. Check `canOpenDroppedFiles` first.
 */
export async function openDroppedDatabase(file: File): Promise<DbInfo> {
  const bridge = webView2();
  if (!bridge?.postMessageWithAdditionalObjects) throw new Error("Use “Open a file…” instead");
  let answer!: (dropped: DroppedDatabase) => void;
  const answered = new Promise<DroppedDatabase>((resolve) => (answer = resolve));
  const stop = await once<DroppedDatabase>(DROP_EVENT, (event) => answer(event.payload));
  try {
    bridge.postMessageWithAdditionalObjects(DROP_MESSAGE, [file]);
  } catch {
    // WebView2 only passes files that are on the disk, not ones dragged out of another app.
    stop();
    throw new Error(`${file.name} isn't a file on this computer. Save it first, then open it.`);
  }
  const { info, error } = await answered;
  if (!info) throw new Error(error ?? "The dropped file couldn't be opened");
  return info;
}

/** Calls `listener` when another process changes the databases; returns a stop function. */
export function watchDesktopChanges(listener: (changes: ExternalChanges) => void): () => void {
  const stop = listen<ExternalChanges>(EXTERNAL_CHANGE_EVENT, (event) => listener(event.payload));
  return () => void stop.then((unlisten) => unlisten());
}

/** The MCP switch and how an MCP client starts this app's MCP server. */
export function mcpStatus(): Promise<McpStatus> {
  return invoke("mcp_status");
}

/** Turns MCP access on or off; returns the new status. */
export function setMcpEnabled(enabled: boolean): Promise<McpStatus> {
  return invoke("set_mcp_enabled", { enabled });
}

/** Lets assistants change things over MCP, or only read; returns the new status. */
export function setMcpAllowChanges(allowed: boolean): Promise<McpStatus> {
  return invoke("set_mcp_allow_changes", { allowed });
}

/** Saves the window's page and database, so assistants can ask what it shows (MCP `app_info`). */
export function setUiState(page: "editor" | "schema", databaseId: string | null): Promise<void> {
  return invoke("set_ui_state", { page, databaseId });
}

/** What assistants did over MCP, newest first. */
export function mcpActivity(limit: number): Promise<McpActivity[]> {
  return invoke("mcp_activity", { limit });
}

export function clearMcpActivity(): Promise<void> {
  return invoke("clear_mcp_activity");
}

/** How long the MCP history is kept (null: forever); returns the new status. */
export function setMcpHistoryDays(days: number | null): Promise<McpStatus> {
  return invoke("set_mcp_history_days", { days });
}

/** Adds Sequill to an assistant's own settings (`MCP_CLIENTS` id); returns what was done. */
export function installMcp(client: string): Promise<string> {
  return invoke("install_mcp", { client });
}

/** Saved queries, kept in the catalog on desktop. */
export const desktopSavedQueries = {
  list: () => invoke<SavedQuery[]>("list_saved_queries"),
  upsert: (query: SavedQuery) => invoke<void>("upsert_saved_query", { query }),
  remove: (id: string) => invoke<boolean>("delete_saved_query", { id }),
};

/** Unsaved schema designs, kept in the catalog on desktop so assistants can edit them too. */
export const desktopDesigns = {
  list: () => invoke<StoredDesign[]>("list_designs"),
  /** The new version, or null when an assistant saved first (then nothing is saved). */
  save: (key: string, draft: unknown, version: number) =>
    invoke<number | null>("save_design", { key, draft, version }),
};

/** A new, empty design for another database type (`dialect` such as "postgresql"). */
export function createDesign(name: string, dialect: string): Promise<DbInfo> {
  return invoke("create_design", { name, dialect });
}

/** A new database with only the structure of a SQLite file or a SQL script, not linked to it. */
export function importSchema(
  name: string,
  dialect: string,
  bytes: Uint8Array,
): Promise<{ database: DbInfo; skipped: string[] }> {
  return invoke("import_schema", bytes, {
    headers: { [NAME_HEADER]: encodeURIComponent(name), [DIALECT_HEADER]: dialect },
  });
}

/** The schema SQLite `statements` make, as CREATE statements for `target`. */
export function exportSchema(statements: string[], target: string): Promise<string> {
  return invoke("export_schema", { statements, target });
}

/** Calls `listener` when an assistant asks the app to show something; returns a stop function. */
export function watchShowRequests(listener: (request: ShowRequest) => void): () => void {
  const stop = listen<ShowRequest>(SHOW_EVENT, (event) => listener(event.payload));
  return () => void stop.then((unlisten) => unlisten());
}

/** Where exports and downloads go. */
export function exportSettings(): Promise<ExportSettings> {
  return invoke("export_settings");
}

/** Makes every export ask where to save, or go straight to the export folder. */
export function setExportAsk(ask: boolean): Promise<ExportSettings> {
  return invoke("set_export_ask", { ask });
}

/** Picks the export folder with the system's folder picker; null when the person cancels. */
export function chooseExportFolder(): Promise<ExportSettings | null> {
  return invoke("choose_export_folder");
}

/**
 * Saves `bytes` as `fileName` in the export folder, or where the person picks when every
 * export asks. Returns the saved file's path; null when they cancel.
 */
export function saveExport(fileName: string, bytes: Uint8Array): Promise<string | null> {
  return invoke("save_export", bytes, {
    headers: { [NAME_HEADER]: encodeURIComponent(fileName) },
  });
}
