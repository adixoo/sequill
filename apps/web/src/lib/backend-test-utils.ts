/** Helpers for the backend tests: a localStorage that lists its keys like a real one, and what an earlier version stored. */

/** A localStorage that lists its keys the way a real one does (`Object.keys(localStorage)`). */
export function fakeStorage(): Storage {
  const data = new Map<string, string>();
  const methods: Record<string, unknown> = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => [...data.keys()][i] ?? null,
    clear: () => data.clear(),
  };
  return new Proxy({} as Storage, {
    get: (_, name: string) => (name === "length" ? data.size : methods[name]),
    set: (_, name: string, value) => {
      methods[name] = value;
      return true;
    },
    ownKeys: () => [...data.keys()],
    getOwnPropertyDescriptor: (_, name: string) =>
      data.has(name) ? { enumerable: true, configurable: true, value: data.get(name) } : undefined,
  });
}

/** Makes `storage` the page's localStorage; the shared UI and the backend look it up when they use it. */
export function installStorage(storage: Storage): void {
  Object.defineProperty(globalThis, "localStorage", { get: () => storage, configurable: true });
  // An event target, so tests can say another window changed something ("storage" events).
  const page = Object.assign(new EventTarget(), { localStorage: storage });
  Object.defineProperty(globalThis, "window", { get: () => page, configurable: true });
}

/** What an earlier version of the web app kept in localStorage (before the shared UI). */

/** `sbe:saved-queries` as the old store wrote it. */
export const LEGACY_SAVED_QUERIES = [
  { id: "a1", name: "Top customers", sql: "SELECT * FROM customers LIMIT 10", updatedAt: 200 },
  // Even older: no id, name or date.
  { sql: "SELECT 1" },
];

/** `sbe:vis-draft:<database id>` as the old designer wrote it: no `objects`, no `colors`. */
export const LEGACY_DRAFT = {
  tables: [
    {
      id: "d1",
      name: "notes",
      withoutRowid: false,
      strict: false,
      columns: [
        {
          name: "id",
          type: "INTEGER",
          primaryKey: true,
          autoIncrement: true,
          notNull: true,
          unique: false,
          defaultValue: "",
          references: null,
        },
      ],
    },
  ],
  addedColumns: {},
  renamedTables: {},
  droppedTables: [],
  columnChanges: {},
};

/** Gives the UI's background work (moving old values into the backend) time to finish. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
