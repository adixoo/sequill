import { describe, expect, test } from "bun:test";
import init from "@sqlite.org/sqlite-wasm";
import { readSqliteHeader } from "./file-header";
import { databaseFile } from "./test-utils";

describe("readSqliteHeader", () => {
  test("reads the header of a real database", async () => {
    const file = await databaseFile("PRAGMA page_size = 8192; CREATE TABLE t (a);");
    const sqlite3 = await init();
    expect(await readSqliteHeader(file)).toMatchObject({
      pageSize: 8192,
      pageCount: file.size / 8192,
      journal: "rollback",
      encoding: "UTF-8",
      freelistPages: 0,
      sqliteVersion: sqlite3.version.libVersion,
    });
  });

  test("reads the user version and application id", async () => {
    const file = await databaseFile(
      "PRAGMA user_version = 7; PRAGMA application_id = 42; CREATE TABLE t (a);",
    );
    expect(await readSqliteHeader(file)).toMatchObject({ userVersion: 7, applicationId: 42 });
  });

  test("reads the journal mode and text encoding bytes", async () => {
    // This WASM build has no UTF-16 or WAL support, so set the header bytes directly.
    const file = await databaseFile("CREATE TABLE t (a);");
    const bytes = await file.arrayBuffer();
    const view = new DataView(bytes);
    view.setUint8(18, 2);
    view.setUint8(19, 2);
    view.setUint32(56, 3);
    expect(await readSqliteHeader(new Blob([bytes]))).toMatchObject({
      journal: "WAL",
      encoding: "UTF-16be",
    });
  });

  test("throws a readable error for files that are not SQLite", async () => {
    await expect(readSqliteHeader(new Blob(["id,name\n".repeat(20)]))).rejects.toThrow(
      "This file doesn’t start with the SQLite header.",
    );
    await expect(readSqliteHeader(new Blob(["not a database"]))).rejects.toThrow(
      "smaller than a SQLite header",
    );
  });
});
