import { describe, expect, test } from "vitest";
import type { QueryFolder, SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import {
  moveFolder,
  moveQuery,
  normalizeSavedQueries,
  queryRows,
  suggestQueryName,
} from "@sequill/ui/utils/data/saved-queries.ts";

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};

describe("normalizeSavedQueries", () => {
  test("keeps current entries and sorts newest first", () => {
    const raw = [
      { id: "a", name: "Old", sql: "SELECT 1", updatedAt: 10 },
      { id: "b", name: "New", sql: "SELECT 2", updatedAt: 20 },
    ];
    expect(normalizeSavedQueries(raw, ids()).map((q) => q.id)).toEqual(["b", "a"]);
  });

  test("gives entries from the old { name, sql } format ids, in their stored order", () => {
    const out = normalizeSavedQueries(
      [
        { name: "First", sql: "SELECT 1" },
        { name: "Second", sql: "SELECT 2" },
      ],
      ids(),
    );
    expect(out.map((q) => [q.id, q.name])).toEqual([
      ["id1", "First"],
      ["id2", "Second"],
    ]);
  });

  test("names unnamed entries from their SQL", () => {
    const [q] = normalizeSavedQueries([{ sql: "-- Top customers\nSELECT 1", name: " " }], ids());
    expect(q.name).toBe("Top customers");
  });

  test("drops entries without SQL and anything that isn't a list", () => {
    expect(normalizeSavedQueries([null, 3, { name: "x" }, { sql: "   " }], ids())).toEqual([]);
    expect(normalizeSavedQueries({ sql: "SELECT 1" }, ids())).toEqual([]);
    expect(normalizeSavedQueries(null, ids())).toEqual([]);
  });
});

describe("suggestQueryName", () => {
  test("uses a leading comment, else the first line", () => {
    expect(suggestQueryName("-- Monthly revenue\nSELECT 1")).toBe("Monthly revenue");
    expect(suggestQueryName("  SELECT * FROM orders\nWHERE 1")).toBe("SELECT * FROM orders");
  });

  test("shortens long lines and falls back when empty", () => {
    expect(suggestQueryName(`SELECT ${"x".repeat(100)}`)).toHaveLength(48);
    expect(suggestQueryName("   ")).toBe("Untitled query");
    expect(suggestQueryName("--")).toBe("Untitled query");
  });
});

describe("folders of saved queries", () => {
  const query = (id: string, updatedAt: number, folderId?: string, position?: number) =>
    ({ id, name: id, sql: "SELECT 1", updatedAt, folderId, position }) satisfies SavedQuery;
  const folders: QueryFolder[] = [
    { id: "B", name: "B", position: 1 },
    { id: "A", name: "A", position: 0 },
  ];
  // Lines: 0 new, 1 old, 2 [A], 3 a1, 4 a2, 5 [B]
  const queries = [
    query("a2", 9, "A", 1),
    query("a1", 1, "A", 0),
    query("old", 2),
    query("new", 3, "gone"), // its folder was deleted elsewhere
  ];
  const ids = (qs: SavedQuery[], fs = folders, closed: string[] = []) =>
    queryRows(qs, fs, new Set(closed)).map((r) =>
      r.kind === "folder" ? `[${r.folder.id}]` : r.query.id,
    );
  /** The list after moving line `from` to line `to`. */
  const after = (from: number, to: number, closed: string[] = []) => {
    const rows = queryRows(queries, folders, new Set(closed));
    const changed = moveQuery(queries, folders, rows, from, to);
    const kept = queries.filter((q) => !changed.some((c) => c.id === q.id));
    return ids([...changed, ...kept]);
  };

  test("lists loose queries first, newest first, then folders in their order", () => {
    expect(ids(queries)).toEqual(["new", "old", "[A]", "a1", "a2", "[B]"]);
    expect(ids(queries, folders, ["A"])).toEqual(["new", "old", "[A]", "[B]"]);
    expect(ids([], [])).toEqual([]);
  });

  test("drops a query on the line it was dragged to, in the folder above that line", () => {
    expect(after(0, 1)).toEqual(["old", "new", "[A]", "a1", "a2", "[B]"]);
    expect(after(0, 2)).toEqual(["old", "[A]", "new", "a1", "a2", "[B]"]);
    expect(after(0, 4)).toEqual(["old", "[A]", "a1", "a2", "new", "[B]"]);
    expect(after(0, 5)).toEqual(["old", "[A]", "a1", "a2", "[B]", "new"]);
    expect(after(4, 0)).toEqual(["a2", "new", "old", "[A]", "a1", "[B]"]);
    expect(after(3, 4)).toEqual(["new", "old", "[A]", "a2", "a1", "[B]"]);
  });

  test("puts a query dropped on a closed folder first in it", () => {
    expect(after(1, 2, ["A"])).toEqual(["new", "[A]", "old", "a1", "a2", "[B]"]);
  });

  test("moves a folder, and not past the ends", () => {
    expect(ids(queries, moveFolder(folders, "B", 0))).toEqual([
      "new",
      "old",
      "[B]",
      "[A]",
      "a1",
      "a2",
    ]);
    expect(moveFolder(folders, "A", -1)).toEqual([]);
    expect(moveFolder(folders, "B", 2)).toEqual([]);
    expect(moveFolder(folders, "A", 0)).toEqual([]);
  });
});
