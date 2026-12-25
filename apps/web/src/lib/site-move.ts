/**
 * Moves saved databases and settings from an old domain to SITE_URL. Browser storage
 * belongs to one domain, so the old site opens MOVE_PATH on the new one in a tab and
 * the two pages pass the data over with postMessage:
 *
 * 1. The new page tells its opener it is ready (only the old origins can hear it).
 * 2. The old page sends every database and its `sbe:` settings, to SITE_URL only.
 * 3. The new page checks the data, saves what it doesn't have yet, and says done.
 */
import { OLD_SITE_HOSTS, SITE_URL, STORAGE_KEYS } from "@/lib/constants";
import { bootSqlite, getSqlite } from "@/lib/sqlite/client";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";

export const NEW_ORIGIN = new URL(SITE_URL).origin;
export const OLD_ORIGINS: readonly string[] = OLD_SITE_HOSTS.map((host) => `https://${host}`);

const READY = "sequilldb-move-ready";
const DATA = "sequilldb-move-data";
const DONE = "sequilldb-move-done";
/** How long the old page waits for the new tab to load, and then to save everything. */
const MOVE_TIMEOUT_MS = 120_000;
/** How often the new tab repeats that it is ready, until the data arrives. */
const READY_INTERVAL_MS = 300;

/** Every key the app keeps in localStorage starts with this. */
const SETTINGS_PREFIX = "sbe:";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NAME = 500;
/** Every saved query, design and customised table has its own entry. */
const MAX_SETTINGS = 20_000;

export interface MovedDatabase {
  id: string;
  name: string;
  bytes: Uint8Array;
}

export interface MovePayload {
  type: typeof DATA;
  databases: MovedDatabase[];
  settings: Record<string, string>;
}

export interface MoveResult {
  type: typeof DONE;
  /** Databases saved on the new site. */
  moved: number;
  /** Databases the new site already had (moved before). */
  skipped: number;
  /** Why saving stopped, when it did. */
  error?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isDatabase = (value: unknown): value is MovedDatabase =>
  isRecord(value) &&
  typeof value.id === "string" &&
  ID.test(value.id) && // the id becomes part of a file name
  typeof value.name === "string" &&
  value.name.length <= MAX_NAME &&
  value.bytes instanceof Uint8Array;

/** The data another site sent, checked before any of it is saved; null when it isn't a move. */
export function parsePayload(data: unknown): MovePayload | null {
  if (!isRecord(data) || data.type !== DATA) return null;
  const { databases, settings } = data;
  if (!Array.isArray(databases) || !databases.every(isDatabase)) return null;
  if (!isRecord(settings)) return null;
  const entries = Object.entries(settings);
  if (entries.length > MAX_SETTINGS) return null;
  if (!entries.every(([k, v]) => k.startsWith(SETTINGS_PREFIX) && typeof v === "string")) {
    return null;
  }
  return { type: DATA, databases, settings: settings as Record<string, string> };
}

/** The app's own localStorage entries, except the flag that marks this site as moved. */
export function pickSettings(
  storage: Pick<Storage, "length" | "key" | "getItem">,
): Record<string, string> {
  const settings: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(SETTINGS_PREFIX) || key === STORAGE_KEYS.movedToNewSite) continue;
    const value = storage.getItem(key);
    if (value !== null) settings[key] = value;
  }
  return settings;
}

/**
 * Saves the moved settings this site doesn't have yet; returns how many.
 * shortcut: a key set on both sites keeps the new site's value; merge lists (saved queries) if people ask.
 */
export function mergeSettings(
  storage: Pick<Storage, "getItem" | "setItem">,
  settings: Record<string, string>,
): number {
  let added = 0;
  for (const [key, value] of Object.entries(settings)) {
    if (storage.getItem(key) !== null) continue;
    storage.setItem(key, value);
    added++;
  }
  return added;
}

/** Resolves with the first message from one of `origins` and `source` that `accept` returns a value for. */
function nextMessage<T>(
  origins: readonly string[],
  accept: (data: unknown) => T | null,
  source: MessageEventSource,
): Promise<{ value: T; event: MessageEvent }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      window.removeEventListener("message", listen);
      reject(
        new Error(
          `${new URL(SITE_URL).host} didn't answer in time. Keep its tab open and try again.`,
        ),
      );
    }, MOVE_TIMEOUT_MS);
    function listen(event: MessageEvent) {
      if (!origins.includes(event.origin) || event.source !== source) return;
      const value = accept(event.data);
      if (value === null) return;
      clearTimeout(timer);
      window.removeEventListener("message", listen);
      resolve({ value, event });
    }
    window.addEventListener("message", listen);
  });
}

const parseReady = (data: unknown) => (isRecord(data) && data.type === READY ? true : null);

const parseResult = (data: unknown): MoveResult | null =>
  isRecord(data) &&
  data.type === DONE &&
  typeof data.moved === "number" &&
  typeof data.skipped === "number"
    ? {
        type: DONE,
        moved: data.moved,
        skipped: data.skipped,
        error: data.error ? String(data.error) : undefined,
      }
    : null;

/** Old site: sends every database and setting to `target`, a tab open on MOVE_PATH. */
export async function sendToNewSite(target: Window): Promise<MoveResult> {
  // Listen first: the new tab may load before the databases are read.
  const ready = nextMessage([NEW_ORIGIN], parseReady, target);
  await bootSqlite(() => {});
  const sqlite = getSqlite();
  const databases: MovedDatabase[] = [];
  for (const { id, name } of await sqlite.listDatabases()) {
    databases.push({ id, name, bytes: await sqlite.exportDatabase(id) });
  }
  const payload: MovePayload = { type: DATA, databases, settings: pickSettings(localStorage) };
  await ready;
  const done = nextMessage([NEW_ORIGIN], parseResult, target);
  target.postMessage(
    payload,
    NEW_ORIGIN,
    databases.map((db) => db.bytes.buffer as ArrayBuffer),
  );
  const { value } = await done;
  if (value.error) throw new Error(value.error);
  return value;
}

/** New site: asks the tab that opened this one for its data, saves it and replies. */
export async function receiveFromOldSite(opener: Window): Promise<MoveResult> {
  const received = nextMessage(OLD_ORIGINS, parsePayload, opener);
  // Only an old origin receives this; a message to any other opener is dropped. Repeated
  // until the data comes, since the old page may still be loading the code that listens.
  const announce = () => {
    for (const origin of OLD_ORIGINS) opener.postMessage({ type: READY }, origin);
  };
  announce();
  const announcing = setInterval(announce, READY_INTERVAL_MS);
  const { value: payload, event } = await received.finally(() => clearInterval(announcing));

  let moved = 0;
  let skipped = 0;
  const reply = (error?: string): MoveResult => {
    const result: MoveResult = { type: DONE, moved, skipped, error };
    opener.postMessage(result, event.origin);
    return result;
  };
  try {
    await bootSqlite(() => {});
    const sqlite = getSqlite();
    const existing = new Set((await sqlite.listDatabases()).map((db) => db.id));
    for (const db of payload.databases) {
      if (existing.has(db.id)) {
        skipped++;
        continue;
      }
      await sqlite.importDatabase(db.name, db.bytes, db.id);
      moved++;
    }
    mergeSettings(localStorage, payload.settings);
  } catch (error) {
    // Tell the old tab too, so it doesn't wait and keeps offering the move.
    reply(errorMessage(error));
    throw error;
  }
  return reply();
}
