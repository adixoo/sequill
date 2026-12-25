/** The pages' handle to SQLite: the engine of the app's backend. */
import { getBackend } from "@sequill/ui/lib/backend.ts";
import type { DialectApi } from "@sequill/ui/types/lib/backend.ts";
import type { SqliteApi } from "@sequill/ui/types/lib/sqlite/client.ts";

export function getSqlite(): SqliteApi {
  return getBackend().sqlite;
}

/** Whether this app can work with other database types' schemas; the UI hides those parts if not. */
export function hasDialects(): boolean {
  return getBackend().dialects !== undefined;
}

/** Schemas of other database types; only parts of the UI that are shown with them ask. */
export function getDialects(): DialectApi {
  const { dialects } = getBackend();
  if (!dialects) throw new Error("This app can't read other databases' schemas");
  return dialects;
}
