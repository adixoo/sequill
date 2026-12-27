/** What an app gives the shared UI: its SQLite engine and what its platform can do. */
import type { McpActivity, McpStatus, ShowRequest } from "@sequill/ui/types/lib/mcp.ts";
import type { SqliteApi } from "@sequill/ui/types/lib/sqlite/client.ts";
import type { BootProgress, DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import type { QueryFolder, SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";

/** What another process (an assistant over MCP, a sequill-cli command) changed. */
export interface ExternalChanges {
  /** The list of databases (names, sizes, times) changed. */
  catalog: boolean;
  /** Id of the open database when its data or schema changed. */
  database: string | null;
}

/** A schema design as the catalog keeps it; `version` goes up by one on every save. */
export interface StoredDesign {
  key: string;
  draft: unknown;
  version: number;
}

/** Where exports and downloads go (`ExportSettings` in the desktop app's `commands.rs`). */
export interface ExportSettings {
  /** The export folder; also where the save dialog starts when `ask` is on. */
  folder: string;
  /** Every export asks where to save. */
  ask: boolean;
}

/** Schemas of other database types (PostgreSQL, MySQL…), which the Rust engine translates. */
export interface DialectApi {
  /** A new, empty design for another database type (`dialect` such as "postgresql"). */
  createDesign(name: string, dialect: string): Promise<DbInfo>;
  /** A new database with only the structure of a SQLite file or a SQL script, not linked to it. */
  importSchema(
    name: string,
    dialect: string,
    bytes: Uint8Array,
  ): Promise<{ database: DbInfo; skipped: string[] }>;
  /** The schema SQLite `statements` make, as CREATE statements for `target`. */
  exportSchema(statements: string[], target: string): Promise<string>;
}

/** The record of what AI assistants did, and what they ask the window to show. */
export interface AgentApi {
  /** What the app calls one, e.g. "Assistant". */
  who: string;
  /** What the history holds, e.g. "What assistants did over MCP". */
  what: string;
  /** The same in full, shown in the history. */
  description: string;
  /** What they did, newest first. */
  activity(limit: number): Promise<McpActivity[]>;
  clearActivity(): Promise<void>;
  /** Saves the page and database the UI shows, so assistants can ask for them. */
  setUiState(page: "editor" | "schema", databaseId: string | null): Promise<void>;
  /** Calls `listener` when one asks the app to show something; returns a stop function. */
  watchShowRequests(listener: (request: ShowRequest) => void): () => void;
}

/** The MCP server's switches. Every setter returns the new status. */
export interface McpApi {
  status(): Promise<McpStatus>;
  setEnabled(enabled: boolean): Promise<McpStatus>;
  setAllowChanges(allowed: boolean): Promise<McpStatus>;
  /** How long the history is kept; null: forever. */
  setHistoryDays(days: number | null): Promise<McpStatus>;
  /** Adds Sequill to an assistant's own settings (`MCP_CLIENTS` id); returns what was done. */
  install(client: string): Promise<string>;
}

export interface ExportFolderApi {
  settings(): Promise<ExportSettings>;
  /** Makes every export ask where to save, or go straight to the export folder. */
  setAsk(ask: boolean): Promise<ExportSettings>;
  /** Picks the folder with the system's folder picker; null when the person cancels. */
  choose(): Promise<ExportSettings | null>;
}

/**
 * Opening database files: where they are (changes are saved to the file, no copy is made), or,
 * in an app that can't see where a file is, as a copy kept in the app's own storage.
 */
export interface FileApi {
  /** The system's file picker; null when the person cancels. */
  pick?(): Promise<DbInfo | null>;
  /** Opens a dropped file. Missing where the window can't say where the file is. */
  openDropped?(file: File): Promise<DbInfo>;
  /**
   * Keeps a copy of a file in the app's storage; the file itself isn't touched. Used for picked
   * and dropped files where there is no `pick` / `openDropped`.
   */
  importCopy?(file: File): Promise<DbInfo>;
  /** The terminal command that opens a file, for apps with no `pick`. */
  command?: string;
  /** How to open the file `name` instead, where a method above is missing. */
  hint(name: string): string;
}

/** Optional parts are features only some apps have; the UI hides what is missing. */
export interface Backend {
  sqlite: SqliteApi;
  /** Starts the engine, reporting each stage. Returns the SQLite version. */
  boot(onProgress: (p: BootProgress) => void): Promise<string>;
  savedQueries: {
    list(): Promise<SavedQuery[]>;
    upsert(query: SavedQuery): Promise<void>;
    remove(id: string): Promise<boolean>;
  };
  queryFolders: {
    list(): Promise<QueryFolder[]>;
    upsert(folder: QueryFolder): Promise<void>;
    /** Removes the folder and keeps its queries, which are then in no folder. */
    remove(id: string): Promise<boolean>;
  };
  /** Unsaved schema designs. */
  designs: {
    list(): Promise<StoredDesign[]>;
    /** The new version, or null when someone else saved first (then nothing is saved). */
    save(key: string, draft: unknown, version: number): Promise<number | null>;
  };
  /** Calls `listener` when another process changes the databases; returns a stop function. */
  watchChanges(listener: (changes: ExternalChanges) => void): () => void;
  /**
   * Saves a file the app made. `path` says where it went, when the platform tells; null when
   * the person cancels.
   */
  saveFile(fileName: string, bytes: Uint8Array): Promise<{ path?: string } | null>;
  files: FileApi;
  dialects?: DialectApi;
  agents?: AgentApi;
  mcp?: McpApi;
  exportFolder?: ExportFolderApi;
}
