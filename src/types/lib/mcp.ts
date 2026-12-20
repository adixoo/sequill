import type { SortSpec, FilterOp } from "@/types/lib/sqlite/sql";

/** One command an agent ran (or one MCP call in the desktop app), as recorded in the shared history. */
export interface McpActivity {
  id: number;
  /** When it was called (ms since the Unix epoch). */
  at: number;
  tool: string;
  databaseId: string | null;
  databaseName: string | null;
  /** The SQL it ran or showed, if any. */
  sql: string | null;
  /** Its other arguments as JSON (table, filters, rows…), if any. */
  details: string | null;
  /** False when the call failed or was refused. */
  ok: boolean;
  /** Why it failed, if it did. */
  message: string | null;
}

/** A filter as an assistant sends it: values may be numbers, text or lists. */
export interface McpFilter {
  column: string;
  op: FilterOp;
  value?: unknown;
  value2?: unknown;
}

/** What an assistant asked the app to show (sent by `show_in_app` in the MCP server). */
export interface ShowRequest {
  databaseId: string;
  view: "editor" | "table" | "query" | "schema";
  table?: string;
  filters: McpFilter[];
  match: "all" | "any";
  search: string;
  sort: SortSpec[];
  sql?: string;
}
