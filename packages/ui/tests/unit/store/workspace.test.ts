import { beforeEach, describe, expect, test } from "vitest";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";

describe("the Assistant tab", () => {
  beforeEach(() => useWorkspace.setState({ tabs: [], activeTabId: null, queryCounter: 0 }));

  test("queries an assistant shows reuse one tab instead of opening a new one each time", () => {
    const ws = useWorkspace.getState();
    ws.openQuery("SELECT 'mine'");
    ws.showAssistantQuery("SELECT 1");
    ws.showAssistantQuery("SELECT 2");

    const { tabs, activeTabId } = useWorkspace.getState();
    const assistant = tabs.filter((t) => t.kind === "query" && t.assistant);
    expect(tabs).toHaveLength(2);
    expect(assistant).toHaveLength(1);
    expect(assistant[0]).toMatchObject({ title: "Assistant", sql: "SELECT 2" });
    expect(activeTabId).toBe(assistant[0]!.id);
    // The user's own query tab is left alone.
    expect(tabs[0]).toMatchObject({ title: "Query 1", sql: "SELECT 'mine'" });
  });

  test("a closed Assistant tab comes back", () => {
    const ws = useWorkspace.getState();
    ws.showAssistantQuery("SELECT 1");
    ws.closeTab(useWorkspace.getState().activeTabId!);
    ws.showAssistantQuery("SELECT 3");
    expect(useWorkspace.getState().tabs).toMatchObject([{ title: "Assistant", sql: "SELECT 3" }]);
  });
});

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
