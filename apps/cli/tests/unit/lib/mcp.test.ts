import { describe, expect, test } from "vitest";
import {
  activityDetails,
  activityLabel,
  dayLabel,
  describeTool,
  showTableView,
  timeAgo,
} from "@/lib/mcp";

describe("showTableView", () => {
  test("turns an assistant's filters into the filter builder's", () => {
    let n = 0;
    const view = showTableView(
      {
        databaseId: "db",
        view: "table",
        table: "orders",
        filters: [
          { column: "total", op: "between", value: 10, value2: "20" },
          { column: "status", op: "in", value: ["paid", "sent"] },
          { column: "note", op: "null" },
        ],
        match: "any",
        search: "x",
        sort: [{ column: "total", desc: true }],
      },
      () => `f${++n}`,
    );
    expect(view.filters).toEqual([
      { id: "f1", column: "total", op: "between", value: "10", value2: "20" },
      { id: "f2", column: "status", op: "in", value: "paid, sent", value2: undefined },
      { id: "f3", column: "note", op: "null", value: undefined, value2: undefined },
    ]);
    expect(view).toMatchObject({ match: "or", search: "x", page: 0, mode: "data" });
    expect(view.sort).toEqual([{ column: "total", desc: true }]);
  });
});

describe("MCP activity", () => {
  const now = new Date(2026, 10, 17, 15, 0).getTime();
  const call = (details: string | null) => ({
    id: 1,
    at: now,
    tool: "find_rows",
    databaseId: "x",
    databaseName: "Shop",
    sql: null,
    details,
    ok: true,
    message: null,
  });

  test("says what each tool did, and which ones change data", () => {
    expect(describeTool("query")).toEqual({ label: "Query", changes: false });
    expect(describeTool("insert_rows")).toEqual({ label: "Insert rows", changes: true });
    expect(describeTool("new_tool")).toEqual({ label: "new_tool", changes: false });
    expect(describeTool("import_rows")).toEqual({ label: "Import rows", changes: true });
  });

  test("names what was shown", () => {
    expect(activityLabel({ ...call('{"view":"query"}'), tool: "show_in_app" })).toBe("Show query");
    expect(activityLabel({ ...call(null), tool: "show_in_app" })).toBe("Show");
    expect(activityLabel(call('{"table":"customers"}'))).toBe("Find rows");
  });

  test("reads a call's arguments, and survives clipped or odd ones", () => {
    expect(activityDetails(call('{"table":"customers"}'))).toEqual({ table: "customers" });
    expect(activityDetails(call(null))).toEqual({});
    expect(activityDetails(call('{"rows":[1,2'))).toEqual({});
    expect(activityDetails(call("[1]"))).toEqual({});
  });

  test("tells how long ago, then which day", () => {
    expect(timeAgo(now - 20_000, now)).toBe("now");
    expect(timeAgo(now - 5 * 60_000, now)).toBe("5m");
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe("3h");
    expect(dayLabel(now - 3_600_000, now)).toBe("Today");
    expect(dayLabel(new Date(2026, 10, 16, 23, 30).getTime(), now)).toBe("Yesterday");
    expect(dayLabel(new Date(2026, 10, 10, 9, 0).getTime(), now)).not.toMatch(/Today|Yesterday/);
  });
});
