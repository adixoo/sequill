/** Types only the web app's SQLite worker has; the rest come from `@sequill/ui/types/lib/sqlite/types.ts`. */

/**
 * Whether this window holds the database files. Only one window can (the installed app and
 * a browser tab of the site count as two): "released" while this window is in the background,
 * "taken" once another window has claimed them.
 */
export type StorageState = "active" | "released" | "taken";
