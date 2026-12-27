import { expect, test } from "vitest";
import type { IndexInfo, RelationInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { columnKeys, columnMarks } from "@sequill/ui/utils/data/column-marks.ts";

const index = (columns: string[], extra: Partial<IndexInfo> = {}): IndexInfo => ({
  name: columns.join("_"),
  unique: false,
  origin: "c",
  partial: false,
  columns,
  sql: null,
  ...extra,
});

const marks = (column: string, indexes: IndexInfo[]) => {
  const rel = {
    columns: ["order_id", "email", "city"].map((name) => ({
      name,
      pk: name === "order_id" ? 1 : 0,
    })),
    foreignKeys: [{ from: "order_id", table: "orders", to: "id" }],
    indexes,
  } as unknown as RelationInfo;
  return columnMarks(columnKeys(rel, column)).map((m) => m.label);
};

test("a column shows every key it belongs to, the primary key first", () => {
  expect(marks("order_id", [index(["order_id"], { origin: "pk", unique: true })])).toEqual([
    "Primary key",
    "Foreign key to orders",
  ]);
  expect(marks("city", [])).toEqual([]);
});

test("only a full index on the column alone makes it unique", () => {
  expect(marks("email", [index(["email"], { unique: true }), index(["email", "city"])])).toEqual([
    "Unique",
  ]);
  expect(marks("email", [index(["email", "city"], { unique: true })])).toEqual([
    "Unique together with city",
  ]);
  expect(marks("email", [index(["email"], { unique: true, partial: true })])).toEqual(["Indexed"]);
});

test("a composite key names its other columns", () => {
  const rel = {
    columns: [
      { name: "a", pk: 1 },
      { name: "b", pk: 2 },
      { name: "c", pk: 0 },
    ],
    foreignKeys: [
      { id: 0, from: "b", table: "pairs" },
      { id: 0, from: "c", table: "pairs" },
      { id: 1, from: "a", table: "other" },
    ],
    indexes: [],
  } as unknown as RelationInfo;
  expect(columnMarks(columnKeys(rel, "a"))).toEqual([
    { mark: "compositePk", label: "Primary key together with b" },
    { mark: "fk", label: "Foreign key to other" },
  ]);
  expect(columnMarks(columnKeys(rel, "c"))).toEqual([
    { mark: "fk", label: "Foreign key to pairs together with b" },
  ]);
});
