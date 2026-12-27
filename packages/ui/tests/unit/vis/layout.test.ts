import { describe, expect, test } from "vitest";
import {
  autoLayout,
  edgeSides,
  guessLinks,
  nextFreePosition,
  TABLE_MAX_WIDTH,
  TABLE_WIDTH,
  tableHeight,
  tableWidth,
} from "@sequill/ui/features/vis/lib/layout.ts";

const col = (name: string, type: string, notNull = false) => ({ name, type, pk: false, notNull });
const table = (columns: ReturnType<typeof col>[], name = "t", kind = "table") => ({
  name,
  kind,
  columns,
});

describe("table card width", () => {
  test("short tables keep the narrowest width", () => {
    expect(tableWidth(table([]))).toBe(TABLE_WIDTH);
    expect(tableWidth(table([col("id", "uuid")]))).toBe(TABLE_WIDTH);
  });

  test("grows for a long name and type", () => {
    const short = tableWidth(table([col("total_count", "integer")]));
    const long = tableWidth(table([col("created_at", "timestamp with time zone", true)]));
    expect(long).toBeGreaterThan(short);
    expect(long).toBeGreaterThan(TABLE_WIDTH);
  });

  test("grows for a long table name", () => {
    expect(tableWidth(table([], "a".repeat(30)))).toBeGreaterThan(TABLE_WIDTH);
  });

  test("never passes the widest size", () => {
    expect(tableWidth(table([col("x".repeat(200), "varchar(255)")]))).toBe(TABLE_MAX_WIDTH);
  });
});

describe("width-aware placement", () => {
  test("a new table goes right of the widest card's edge", () => {
    expect(nextFreePosition({ a: { x: 0, y: 10 } }, { a: 400 })).toEqual({ x: 480, y: 10 });
    expect(nextFreePosition({ a: { x: 0, y: 10 } })).toEqual({ x: TABLE_WIDTH + 80, y: 10 });
  });

  test("a wide card on the left counts as stacked until the other clears it", () => {
    const widths = { source: 400, target: TABLE_WIDTH };
    expect(edgeSides({ x: 0, y: 0 }, { x: 260, y: 0 }, false, widths)).toEqual({
      source: "R",
      target: "R",
    });
    expect(edgeSides({ x: 0, y: 0 }, { x: 400, y: 0 }, false, widths)).toEqual({
      source: "R",
      target: "L",
    });
  });
});

describe("auto-arrange", () => {
  /** Lays the tables out; returns them with their size, after checking that none overlap. */
  const arrange = (columns: Record<string, number>, links: [string, string][] = []) => {
    const cards = Object.entries(columns).map(([id, n]) => ({
      id,
      columns: n,
      width: TABLE_WIDTH,
    }));
    const at = autoLayout(
      cards,
      links.map(([source, target]) => ({ source, target })),
    );
    const boxes = cards.map((c) => ({ ...at[c.id], height: tableHeight(c.columns) }));
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const apart =
          Math.abs(a.x - b.x) >= TABLE_WIDTH || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }),
    );
    return {
      at,
      width: Math.max(...boxes.map((b) => b.x)) + TABLE_WIDTH,
      height: Math.max(...boxes.map((b) => b.y + b.height)),
    };
  };
  const many = (n: number, prefix = "t") =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, 3 + (i % 9)]));

  test("tables without links fill the screen, not one column", () => {
    const { width, height } = arrange(many(14));
    expect(width / height).toBeGreaterThan(1);
    expect(width / height).toBeLessThan(2.5);
  });

  test("a table many others point to has them on both sides", () => {
    const leaves = many(20);
    const { at, width, height } = arrange(
      { ...leaves, users: 8 },
      Object.keys(leaves).map((id) => [id, "users"]),
    );
    const xs = Object.keys(leaves).map((id) => at[id].x);
    expect(Math.min(...xs)).toBeLessThan(at.users.x);
    expect(Math.max(...xs)).toBeGreaterThan(at.users.x);
    expect(width / height).toBeGreaterThan(0.8);
  });

  test("linked tables stay together, apart from the rest", () => {
    const { at } = arrange({ ...many(12), orders: 5, customers: 6 }, [["orders", "customers"]]);
    expect(at.customers.x - at.orders.x).toBe(TABLE_WIDTH + 120);
  });

  test("a link to a table that isn't being placed is left out", () => {
    const { at } = arrange({ a: 3, b: 3 }, [
      ["a", "b"],
      ["b", "elsewhere"],
    ]);
    expect(Object.keys(at).sort()).toEqual(["a", "b"]);
  });

  test("no tables, one table and a table linked to itself work", () => {
    expect(autoLayout([], [])).toEqual({});
    expect(arrange({ a: 3 }, [["a", "a"]]).at).toEqual({ a: { x: 24, y: 24 } });
  });
});

describe("links guessed from names", () => {
  const tables = (schema: Record<string, string[]>) =>
    Object.entries(schema).map(([name, columns]) => ({
      id: name,
      name,
      columns: columns.map((c) => ({ name: c })),
    }));
  const guess = (
    schema: Record<string, string[]>,
    edges: { source: string; target: string }[] = [],
  ) => guessLinks(tables(schema), edges).map((l) => `${l.source} > ${l.target}`);

  test("a column named after a table, in any style", () => {
    expect(
      guess({
        customers: ["id"],
        Categories: ["id"],
        addresses: ["id"],
        orders: ["id", "customer_id", "categoryId", "billing_address_id", "paid"],
      }),
    ).toEqual(["orders > customers", "orders > Categories", "orders > addresses"]);
  });

  test("a table named after another, only when nothing else links it", () => {
    const schema = { job: ["id"], job_postings: ["id"], jobless: ["id"], leads: ["id"] };
    expect(guess(schema)).toEqual(["job_postings > job"]);
    expect(guess(schema, [{ source: "job_postings", target: "leads" }])).toEqual([]);
  });
});
