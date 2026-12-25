import { beforeEach, describe, expect, test } from "bun:test";
import { useWorkspace } from "./workspace";

const titles = () =>
  useWorkspace.getState().tabs.map((t) => (t.kind === "query" ? t.title : t.table));
const idOf = (title: string) =>
  useWorkspace.getState().tabs.find((t) => t.kind === "query" && t.title === title)!.id;

describe("closeTabsToRight", () => {
  beforeEach(() => {
    useWorkspace.setState({ tabs: [], activeTabId: null, queryCounter: 0 });
    for (let i = 0; i < 4; i++) useWorkspace.getState().openQuery();
  });

  test("keeps the tab and those before it, and the active tab when it stays", () => {
    useWorkspace.getState().setActiveTab(idOf("Query 1"));
    useWorkspace.getState().closeTabsToRight(idOf("Query 2"));
    expect(titles()).toEqual(["Query 1", "Query 2"]);
    expect(useWorkspace.getState().activeTabId).toBe(idOf("Query 1"));
  });

  test("activates the tab when the active one was closed", () => {
    useWorkspace.getState().closeTabsToRight(idOf("Query 2"));
    expect(useWorkspace.getState().activeTabId).toBe(idOf("Query 2"));
  });

  test("changes nothing on the last tab", () => {
    useWorkspace.getState().closeTabsToRight(idOf("Query 4"));
    expect(titles()).toEqual(["Query 1", "Query 2", "Query 3", "Query 4"]);
  });
});
