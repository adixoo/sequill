import { describe, expect, test } from "bun:test";
import { mergeSettings, parsePayload, pickSettings } from "./site-move";

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const db = (over: Record<string, unknown> = {}) => ({
  id: ID,
  name: "shop",
  bytes: new Uint8Array([1, 2]),
  ...over,
});
const payload = (over: Record<string, unknown> = {}) => ({
  type: "sequilldb-move-data",
  databases: [db()],
  settings: { "sbe:density": '"compact"' },
  ...over,
});

/** A localStorage stand-in backed by a Map. */
function memoryStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    map,
  };
}

describe("parsePayload", () => {
  test("accepts a well-formed move", () => {
    expect(parsePayload(payload())?.databases[0]?.id).toBe(ID);
    expect(parsePayload(payload({ databases: [] }))?.databases).toEqual([]);
  });

  test("turns away anything else", () => {
    expect(parsePayload(null)).toBeNull();
    expect(parsePayload({ ...payload(), type: "other" })).toBeNull();
    expect(parsePayload(payload({ databases: "x" }))).toBeNull();
    expect(parsePayload(payload({ settings: null }))).toBeNull();
  });

  test("rejects ids that aren't UUIDs, since they become file names", () => {
    expect(parsePayload(payload({ databases: [db({ id: "../catalog" })] }))).toBeNull();
    expect(parsePayload(payload({ databases: [db({ id: `${ID}/x` })] }))).toBeNull();
  });

  test("rejects bad names, bytes and settings", () => {
    expect(parsePayload(payload({ databases: [db({ name: 1 })] }))).toBeNull();
    expect(parsePayload(payload({ databases: [db({ name: "x".repeat(501) })] }))).toBeNull();
    expect(parsePayload(payload({ databases: [db({ bytes: [1, 2] })] }))).toBeNull();
    expect(parsePayload(payload({ settings: { theme: "dark" } }))).toBeNull();
    expect(parsePayload(payload({ settings: { "sbe:x": 1 } }))).toBeNull();
  });
});

describe("pickSettings", () => {
  test("takes the app's keys, but not the moved flag", () => {
    const storage = memoryStorage({
      "sbe:density": '"compact"',
      "sbe:moved-to-new-site": "true",
      theme: "dark",
    });
    expect(pickSettings(storage)).toEqual({ "sbe:density": '"compact"' });
  });
});

describe("mergeSettings", () => {
  test("adds only the keys this site doesn't have", () => {
    const storage = memoryStorage({ "sbe:density": '"comfortable"' });
    const added = mergeSettings(storage, {
      "sbe:density": '"compact"',
      "sbe:saved-queries": "[]",
    });
    expect(added).toBe(1);
    expect(storage.map.get("sbe:density")).toBe('"comfortable"');
    expect(storage.map.get("sbe:saved-queries")).toBe("[]");
  });
});
