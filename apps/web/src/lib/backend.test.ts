import { describe, expect, mock, test } from "bun:test";
import type { SavedQuery } from "@sequill/ui/types/utils/data/saved-queries.ts";
import {
  fakeStorage,
  LEGACY_DRAFT,
  LEGACY_SAVED_QUERIES,
  settle,
  installStorage,
} from "./backend-test-utils";

// The browser of someone who used the web app before it ran the shared UI.
const storage = fakeStorage();
installStorage(storage);
storage.setItem("sbe:saved-queries", JSON.stringify(LEGACY_SAVED_QUERIES));
storage.setItem("sbe:vis-draft:db-1", JSON.stringify(LEGACY_DRAFT));

const created: string[] = [];
const fakeSqlite = {
  createDatabase: mock(async (name: string) => {
    created.push(name);
    return { id: "new-db", name };
  }),
  deleteDatabase: mock(async () => {}),
};
mock.module("@/lib/sqlite/client", () => ({
  getSqlite: () => fakeSqlite,
  bootSqlite: async () => "3.0",
}));

const { webBackend } = await import("./backend");
const { setBackend } = await import("@sequill/ui/lib/backend.ts");
// Imported first, so that setting the backend starts what the app starts when it boots.
const { useSavedQueries } = await import("@sequill/ui/store/saved-queries.ts");
const drafts = await import("@sequill/ui/features/vis/lib/drafts.ts");

setBackend(webBackend);
await settle();

describe("a user's saved queries from before the shared UI", () => {
  test("survive the UI's move into the backend, which removes its own old copy", async () => {
    // The UI cleaned up its old key...
    expect(storage.getItem("sbe:saved-queries")).toBeNull();
    // ...and the queries are still there, in the backend's own storage and in the list.
    const stored = await webBackend.savedQueries.list();
    expect(stored.map((q) => q.sql).sort()).toEqual(
      ["SELECT * FROM customers LIMIT 10", "SELECT 1"].sort(),
    );
    expect(stored.map((q) => q.name).sort()).toEqual(["SELECT 1", "Top customers"]);
    expect(useSavedQueries.getState().queries).toHaveLength(2);
  });

  test("are still there when the list is read again at the next start", async () => {
    await useSavedQueries.getState().reload();
    expect(
      useSavedQueries
        .getState()
        .queries.map((q) => q.name)
        .sort(),
    ).toEqual(["SELECT 1", "Top customers"]);
  });

  test("a query saved now is kept under its own key", async () => {
    const query: SavedQuery = { id: "q1", name: "Mine", sql: "SELECT 2", updatedAt: 5 };
    await webBackend.savedQueries.upsert(query);
    expect(storage.getItem("sbe:saved-query:q1")).not.toBeNull();
    expect(storage.getItem("sbe:saved-queries")).toBeNull();
    expect(await webBackend.savedQueries.remove("q1")).toBe(true);
    expect(await webBackend.savedQueries.remove("q1")).toBe(false);
  });
});

describe("folders of saved queries", () => {
  test("are kept in the browser; deleting one keeps its queries, and undo puts them back", async () => {
    const store = useSavedQueries.getState();
    const query = store.add("In a folder", "SELECT 3");
    store.addFolder(" Reports ");
    const [folder] = useSavedQueries.getState().folders;
    store.arrange({ queries: [{ ...query, folderId: folder.id, position: 0 }] });
    store.rename(query.id, "Renamed");
    await store.reload();
    const stored = async () =>
      (await webBackend.savedQueries.list()).find((q) => q.id === query.id);
    expect(await webBackend.queryFolders.list()).toEqual([
      { id: folder.id, name: "Reports", position: 0 },
    ]);
    expect(await stored()).toMatchObject({ name: "Renamed", folderId: folder.id, position: 0 });

    const removed = store.removeFolder(folder.id)!;
    await settle();
    expect(await webBackend.queryFolders.list()).toEqual([]);
    expect(await stored()).toMatchObject({ name: "Renamed", folderId: null, position: null });

    store.restoreFolder(removed);
    await store.reload();
    expect(useSavedQueries.getState().folders).toEqual([folder]);
    expect(await stored()).toMatchObject({ folderId: folder.id, position: 0 });
    await webBackend.queryFolders.remove(folder.id);
    await webBackend.savedQueries.remove(query.id);
  });
});

describe("a user's unsaved design from before the shared UI", () => {
  test("survives the UI's move into the backend, which removes its own old copy", async () => {
    expect(storage.getItem("sbe:vis-draft:db-1")).toBeNull();
    const [design] = await webBackend.designs.list();
    expect(design.key).toBe("db-1");
    expect((design.draft as typeof LEGACY_DRAFT).tables[0].name).toBe("notes");
    // The designer reads it; an old draft has none of the newer fields, which are filled in.
    expect(drafts.readDraft("db-1").tables[0].name).toBe("notes");
    expect(drafts.readDraft("db-1").objects).toEqual({});
    expect(drafts.hasUnsavedDesign("db-1")).toBe(true);
  });

  test("a draft saved in the designer reaches the backend's storage", async () => {
    drafts.writeDraft("db-4", { ...drafts.readDraft("db-1"), droppedTables: ["x"] });
    await settle();
    expect(storage.getItem("sbe:design:db-4")).not.toBeNull();
  });
});

describe("designs", () => {
  test("saving refuses a stale version and counts up", async () => {
    expect(await webBackend.designs.save("v", { a: 1 }, 0)).toBe(1);
    expect(await webBackend.designs.save("v", { a: 2 }, 0)).toBeNull();
    expect(await webBackend.designs.save("v", { a: 2 }, 1)).toBe(2);
    const stored = (await webBackend.designs.list()).find((d) => d.key === "v");
    expect(stored).toEqual({ key: "v", draft: { a: 2 }, version: 2 });
  });

  test("a design made without a database moves into a new one", async () => {
    storage.setItem("sbe:vis-draft:blank", JSON.stringify(LEGACY_DRAFT));
    const listed = await webBackend.designs.list();
    expect(created).toEqual(["Unsaved design"]);
    expect(listed.map((d) => d.key)).toContain("new-db");
    expect(storage.getItem("sbe:vis-draft:blank")).toBeNull();
  });

  test("a blank design whose move failed is moved at the next start, with its layout", async () => {
    created.length = 0;
    storage.setItem("sbe:vis-layout:blank", '{"t:notes":{"x":1,"y":2}}');
    storage.setItem("sbe:vis-colors:blank", '{"t:notes":"mint"}');
    // After a failed move the UI itself stores the design under the key "blank".
    storage.setItem("sbe:design:blank", JSON.stringify({ draft: LEGACY_DRAFT, version: 1 }));
    const listed = await webBackend.designs.list();
    expect(created).toEqual(["Unsaved design"]);
    expect(listed.map((d) => d.key)).toContain("new-db");
    expect(listed.map((d) => d.key)).not.toContain("blank");
    expect(storage.getItem("sbe:vis-layout:new-db")).toBe('{"t:notes":{"x":1,"y":2}}');
    expect(storage.getItem("sbe:vis-colors:new-db")).toBe('{"t:notes":"mint"}');
    storage.removeItem("sbe:design:new-db");
  });

  test("a blank design that can't be stored leaves no empty database behind", async () => {
    fakeSqlite.deleteDatabase.mockClear();
    storage.setItem("sbe:vis-draft:blank", JSON.stringify(LEGACY_DRAFT));
    const setItem = storage.setItem;
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    await webBackend.designs.list();
    storage.setItem = setItem;
    expect(fakeSqlite.deleteDatabase).toHaveBeenCalledWith("new-db");
    expect(storage.getItem("sbe:vis-draft:blank")).not.toBeNull();
    storage.removeItem("sbe:vis-draft:blank");
  });

  test("an empty blank design is left for the UI to clear", async () => {
    created.length = 0;
    storage.setItem(
      "sbe:vis-draft:blank",
      JSON.stringify({
        tables: [],
        addedColumns: {},
        renamedTables: {},
        droppedTables: [],
        columnChanges: {},
      }),
    );
    await webBackend.designs.list();
    expect(created).toEqual([]);
  });

  test("deleting a database drops its design", async () => {
    await webBackend.designs.save("gone", { a: 1 }, 0);
    await webBackend.sqlite.deleteDatabase("gone");
    expect((await webBackend.designs.list()).map((d) => d.key)).not.toContain("gone");
  });
});

describe("another window", () => {
  test("its saved queries and designs are reported as a change, other settings aren't", () => {
    const changes: unknown[] = [];
    const stop = webBackend.watchChanges((change) => changes.push(change));
    const change = (key: string | null) =>
      window.dispatchEvent(Object.assign(new Event("storage"), { key }));
    change("sbe:density");
    expect(changes).toEqual([]);
    change("sbe:design:db-1");
    change("sbe:saved-query:q1");
    change("sbe:query-folder:f1");
    change(null); // everything was cleared
    expect(changes).toEqual(Array(4).fill({ catalog: true, database: null }));
    stop();
    change("sbe:design:db-1");
    expect(changes).toHaveLength(4);
  });
});

describe("downloads", () => {
  test("hand the file to the browser", async () => {
    const clicks: string[] = [];
    const anchor = { href: "", download: "", click: () => clicks.push(anchor.download) };
    Object.assign(globalThis, { document: { createElement: () => anchor } });
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    expect(await webBackend.saveFile("a.sql", new Uint8Array([1]))).toEqual({});
    expect(clicks).toEqual(["a.sql"]);
  });
});
