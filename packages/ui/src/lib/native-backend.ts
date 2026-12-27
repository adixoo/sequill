/**
 * The parts of a backend that Sequill's Rust engine provides. The desktop app and sequill-cli
 * offer the same commands with the same arguments; each app only supplies the transport.
 */
import { decodeRows, encodeCell, encodeRow } from "@sequill/ui/lib/sqlite/cell-codec.ts";
import type {
  AgentApi,
  Backend,
  DialectApi,
  ExternalChanges,
} from "@sequill/ui/types/lib/backend.ts";
import type { ShowRequest } from "@sequill/ui/types/lib/mcp.ts";
import type { WireCell } from "@sequill/ui/types/lib/sqlite/cell-codec.ts";
import type { SqliteApi } from "@sequill/ui/types/lib/sqlite/client.ts";
import type { QueryResult, StatementResult } from "@sequill/ui/types/lib/sqlite/types.ts";

/** Headers that describe raw bytes: a percent-encoded name, and the schema's database type. */
export const NAME_HEADER = "x-sequill-name";
const DIALECT_HEADER = "x-sequill-dialect";

/** How an app reaches the engine. Methods reject with an Error that has the engine's message. */
export interface Transport {
  /** Calls a command with JSON arguments. */
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  /** Calls a command that answers raw bytes. */
  invokeBytes(command: string, args: Record<string, unknown>): Promise<Uint8Array>;
  /** Calls a command with raw bytes, described by headers. */
  send<T>(command: string, bytes: Uint8Array, headers: Record<string, string>): Promise<T>;
  /** Calls `listener` with each event's payload; returns a stop function. */
  listen<T>(event: "external-change" | "show", listener: (payload: T) => void): () => void;
}

type Wire<T extends QueryResult> = Omit<T, "rows"> & { rows: WireCell[][] };
const decodeResult = <T extends QueryResult>(result: Wire<T>): T =>
  ({ ...result, rows: decodeRows(result.rows) }) as T;

function nativeSqlite({ invoke, invokeBytes }: Transport): SqliteApi {
  return {
    listDatabases: () => invoke("list_databases"),
    createDatabase: (name, seedSql) => invoke("create_database", { name, seedSql }),
    exportDatabase: (id) => invokeBytes("export_database", { id }),
    renameDatabase: (id, name) => invoke("rename_database", { id, name }),
    deleteDatabase: (id) => invoke("delete_database", { id }),
    open: (id) => invoke("open_database", { id }),
    schema: (id) => invoke("schema", { id }),
    count: (id, sql, params) => invoke("count", { id, sql, params: params.map(encodeCell) }),
    query: async (id, sql, params = [], limit) =>
      decodeResult(
        await invoke<Wire<QueryResult>>("query", {
          id,
          sql,
          params: params.map(encodeCell),
          limit,
        }),
      ),
    execScript: async (id, sql, rowLimit) =>
      (await invoke<Wire<StatementResult>[]>("exec_script", { id, sql, rowLimit })).map(
        decodeResult,
      ),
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
}

type NativeBackend = Pick<
  Backend,
  "sqlite" | "boot" | "savedQueries" | "queryFolders" | "designs" | "watchChanges"
> & {
  dialects: DialectApi;
  agents: Omit<AgentApi, "who" | "what" | "description">;
};

export function nativeBackend(transport: Transport): NativeBackend {
  const { invoke, send, listen } = transport;
  return {
    sqlite: nativeSqlite(transport),
    async boot(onProgress) {
      onProgress({ stage: "engine", message: "Starting SQLite" });
      const version = await invoke<string>("sqlite_version");
      onProgress({ stage: "ready", message: "Ready" });
      return version;
    },
    savedQueries: {
      list: () => invoke("list_saved_queries"),
      upsert: (query) => invoke("upsert_saved_query", { query }),
      remove: (id) => invoke("delete_saved_query", { id }),
    },
    queryFolders: {
      list: () => invoke("list_query_folders"),
      upsert: (folder) => invoke("upsert_query_folder", { folder }),
      remove: (id) => invoke("delete_query_folder", { id }),
    },
    designs: {
      list: () => invoke("list_designs"),
      save: (key, draft, version) => invoke("save_design", { key, draft, version }),
    },
    watchChanges: (listener) => listen<ExternalChanges>("external-change", listener),
    dialects: {
      createDesign: (name, dialect) => invoke("create_design", { name, dialect }),
      importSchema: (name, dialect, bytes) =>
        send("import_schema", bytes, {
          [NAME_HEADER]: encodeURIComponent(name),
          [DIALECT_HEADER]: dialect,
        }),
      exportSchema: (statements, target) => invoke("export_schema", { statements, target }),
    },
    agents: {
      activity: (limit) => invoke("mcp_activity", { limit }),
      clearActivity: () => invoke("clear_mcp_activity"),
      setUiState: (page, databaseId) => invoke("set_ui_state", { page, databaseId }),
      watchShowRequests: (listener) => listen<ShowRequest>("show", listener),
    },
  };
}
