import { beforeAll, describe, expect, test, vi } from "vitest";
import { STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import { EMPTY_DRAFT } from "@sequill/ui/features/vis/lib/model.ts";

// A backend that can't store designs (the web app's storage is full or blocked).
const { errors } = vi.hoisted(() => ({ errors: [] as string[] }));
vi.mock("@sequill/ui/components/atoms/toast.tsx", () => ({
  toast: { warning: (m: string) => errors.push(m), error: (m: string) => errors.push(m) },
}));
vi.mock("@sequill/ui/lib/backend.ts", () => {
  const backend = {
    designs: {
      list: async () => [],
      save: async () => {
        throw new Error("storage full");
      },
    },
    watchChanges: () => () => undefined,
  };
  return {
    getBackend: () => backend,
    onBackend: (start: (b: typeof backend) => void) => start(backend),
  };
});

const local = new Map<string, string>();
const key = STORAGE_KEYS.visDraft + "db1";
local.set(key, JSON.stringify({ ...EMPTY_DRAFT, droppedTables: ["a"] }));

beforeAll(async () => {
  Object.assign(globalThis, {
    window: {
      localStorage: Object.assign(Object.create(null), {
        getItem: (k: string) => local.get(k) ?? null,
        setItem: (k: string, v: string) => local.set(k, v),
        removeItem: (k: string) => local.delete(k),
      }),
    },
  });
  Object.defineProperty(window.localStorage, key, { enumerable: true, get: () => local.get(key) });
  const drafts = await import("@sequill/ui/features/vis/lib/drafts.ts");
  await drafts.reloadDrafts();
});

describe("a draft kept in the window's own storage", () => {
  test("stays there when the backend can't store it, and the failure is shown", async () => {
    expect(local.has(key)).toBe(true);
    expect(errors.some((e) => e.includes("storage full"))).toBe(true);
  });
});
