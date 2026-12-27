/**
 * Reads facts about a SQLite file from its 100-byte header, without the SQLite engine. Used by
 * the landing page to check a visitor's file in the tab, so it stays small and only ever reads;
 * see https://www.sqlite.org/fileformat2.html.
 */

export const SQLITE_HEADER_SIZE = 100;
const MAGIC = "SQLite format 3\0";

export type TextEncodingName = "UTF-8" | "UTF-16le" | "UTF-16be";

export interface SqliteFileHeader {
  pageSize: number;
  /** Pages in the file, from the header when it is valid, else from the file size. */
  pageCount: number;
  journal: "WAL" | "rollback";
  encoding: TextEncodingName;
  freelistPages: number;
  userVersion: number;
  applicationId: number;
  /** Version of the SQLite library that last wrote the file, e.g. "3.54.1". */
  sqliteVersion: string;
}

export type SchemaKind = "table" | "view" | "index" | "trigger";

export interface SchemaEntry {
  kind: SchemaKind;
  name: string;
}

export interface SqliteFileReport {
  header: SqliteFileHeader;
  schema: SchemaEntry[];
}

const ENCODINGS: Record<number, TextEncodingName> = { 1: "UTF-8", 2: "UTF-16le", 3: "UTF-16be" };

/** "3054001" → "3.54.1" */
function versionString(n: number): string {
  return `${Math.floor(n / 1_000_000)}.${Math.floor(n / 1000) % 1000}.${n % 1000}`;
}

/** Reads the header of a file chosen by the user. Throws an Error with a readable message. */
export async function readSqliteHeader(file: Blob): Promise<SqliteFileHeader> {
  const bytes = new Uint8Array(await file.slice(0, SQLITE_HEADER_SIZE).arrayBuffer());
  if (bytes.length < SQLITE_HEADER_SIZE) {
    throw new Error("The file is smaller than a SQLite header.");
  }
  const magic = String.fromCharCode(...bytes.subarray(0, MAGIC.length));
  if (magic !== MAGIC) throw new Error("This file doesn’t start with the SQLite header.");
  const view = new DataView(bytes.buffer);
  const rawPageSize = view.getUint16(16);
  const pageSize = rawPageSize === 1 ? 65_536 : rawPageSize;
  if (pageSize < 512 || (pageSize & (pageSize - 1)) !== 0) {
    throw new Error("The header has an invalid page size.");
  }
  const encoding = ENCODINGS[view.getUint32(56)] ?? "UTF-8";
  const changeCounter = view.getUint32(24);
  const headerPages = view.getUint32(28);
  // The in-header size is only trusted when it was written by a library that keeps it current.
  const headerPagesValid = headerPages > 0 && view.getUint32(92) === changeCounter;
  return {
    pageSize,
    pageCount: headerPagesValid ? headerPages : Math.ceil(file.size / pageSize),
    journal: view.getUint8(18) === 2 ? "WAL" : "rollback",
    encoding,
    freelistPages: view.getUint32(36),
    userVersion: view.getInt32(60),
    applicationId: view.getUint32(68),
    sqliteVersion: versionString(view.getUint32(96)),
  };
}
