import type { DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";

/** What another process (an AI assistant over MCP) changed. */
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

/** Where exports and downloads go (`ExportSettings` in `src-tauri/src/commands.rs`). */
export interface ExportSettings {
  /** The export folder; also where the save dialog starts when `ask` is on. */
  folder: string;
  /** Every export asks where to save. */
  ask: boolean;
}

/** The app's answer to a dropped database file (`Dropped` in `src-tauri/src/file_drop.rs`). */
export interface DroppedDatabase {
  info: DbInfo | null;
  error: string | null;
}
