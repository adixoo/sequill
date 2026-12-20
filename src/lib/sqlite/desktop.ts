/**
 * The SQLite API backed by sequill-cli's web server (`crates/sequill-cli/src/server.rs`): one
 * `POST /api/call/<command>` per command, the same commands and arguments as the desktop app's
 * Tauri backend, and one Server-Sent Events stream for changes and show requests.
 */
import type { SavedQuery } from "@/types/utils/data/saved-queries";
import type { ShowRequest, McpActivity } from "@/types/lib/mcp";
import type { SqliteApi } from "@/types/lib/sqlite/client";
import { decodeRows, encodeCell, encodeRow } from "./cell-codec";
import type { WireCell } from "@/types/lib/sqlite/cell-codec";
import type { DbInfo, StatementResult, QueryResult } from "@/types/lib/sqlite/types";
import type { ExternalChanges, StoredDesign } from "@/types/lib/sqlite/desktop";

/** Matches `NAME_HEADER` in `server.rs`. */
const NAME_HEADER = "x-sequill-name";
/** Matches `DIALECT_HEADER` in `server.rs`. */
const DIALECT_HEADER = "x-sequill-dialect";
/** Match `EXTERNAL_CHANGE_EVENT` and `SHOW_EVENT` in `server.rs`. */
const EXTERNAL_CHANGE_EVENT = "external-change";
const SHOW_EVENT = "show";

/** Raw bytes to send instead of JSON arguments, with headers that describe them. */
interface RawBody {
  bytes: Uint8Array;
  headers: Record<string, string>;
}

/** Sends a command; the server answers JSON, or raw bytes for `export_database`. */
async function send(cmd: string, args?: object | RawBody): Promise<Response> {
  const raw = args && "bytes" in args ? (args as RawBody) : null;
  const response = await fetch(`/api/call/${cmd}`, {
    method: "POST",
    headers: raw ? raw.headers : { "content-type": "application/json" },
    body: raw ? (raw.bytes as BodyInit) : JSON.stringify(args ?? {}),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `${cmd} failed (${response.status})`);
  }
  return response;
}

/** Calls a command and reads its JSON answer. Errors become Error objects with the server's text. */
async function invoke<T>(cmd: string, args?: object | RawBody): Promise<T> {
  return (await (await send(cmd, args)).json()) as T;
}

let events: EventSource | null = null;

/** Calls `listener` with each `name` event from the server; returns a stop function. */
function listen<T>(name: string, listener: (payload: T) => void): () => void {
  events ??= new EventSource("/api/events");
  const handle = (event: MessageEvent<string>) => listener(JSON.parse(event.data) as T);
  events.addEventListener(name, handle);
  return () => events?.removeEventListener(name, handle);
}

type Wire<T extends QueryResult> = Omit<T, "rows"> & { rows: WireCell[][] };
const decodeResult = <T extends QueryResult>(result: Wire<T>): T =>
  ({ ...result, rows: decodeRows(result.rows) }) as T;

export const desktopSqlite: SqliteApi = {
  listDatabases: () => invoke("list_databases"),
  createDatabase: (name, seedSql) => invoke("create_database", { name, seedSql }),
  exportDatabase: async (id) =>
    new Uint8Array(await (await send("export_database", { id })).arrayBuffer()),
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

/** The command that opens a file where it is: browsers can't tell the server a file's path. */
export const OPEN_FILE_COMMAND = "sequill-cli open <path>";

/** Browsers can't give a file's path, so files are opened in place from the CLI. */
export function openDatabaseFile(): Promise<DbInfo | null> {
  return Promise.reject(
    new Error(`To edit a file where it is, run \`${OPEN_FILE_COMMAND}\` in a terminal`),
  );
}

/** Calls `listener` when another process changes the databases; returns a stop function. */
export function watchDesktopChanges(listener: (changes: ExternalChanges) => void): () => void {
  return listen(EXTERNAL_CHANGE_EVENT, listener);
}

/** Saves the page and database the UI shows, so `sequill-cli status` can tell agents. */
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
  return invoke("import_schema", {
    bytes,
    headers: { [NAME_HEADER]: encodeURIComponent(name), [DIALECT_HEADER]: dialect },
  });
}

/** The schema SQLite `statements` make, as CREATE statements for `target`. */
export function exportSchema(statements: string[], target: string): Promise<string> {
  return invoke("export_schema", { statements, target });
}

/** Calls `listener` when an assistant asks the app to show something; returns a stop function. */
export function watchShowRequests(listener: (request: ShowRequest) => void): () => void {
  return listen(SHOW_EVENT, listener);
}

/** Downloads `bytes` as `fileName` through the browser; returns the file's name. */
export function saveExport(fileName: string, bytes: Uint8Array): Promise<string | null> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName });
  link.click();
  // The browser has started the download by the next task.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return Promise.resolve(fileName);
}
