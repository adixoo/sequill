import { describe, expect, test } from "vitest";
import { crc32, zip } from "@sequill/ui/lib/zip.ts";

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("crc32", () => {
  test("matches the standard checksum", () => {
    expect(crc32(new TextEncoder().encode("hello"))).toBe(0x3610a686);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("zip", () => {
  test("stores each file under its path, with a directory that lists them all", () => {
    const out = zip({ "a/b.json": "{}", "é.txt": "héllo" });
    const view = new DataView(out.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);

    const end = out.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);

    // Walk the directory, then read each file back from its local header.
    let at = view.getUint32(end + 16, true);
    const files: Record<string, string> = {};
    for (let i = 0; i < 2; i++) {
      expect(view.getUint32(at, true)).toBe(0x02014b50);
      const size = view.getUint32(at + 24, true);
      const nameLength = view.getUint16(at + 28, true);
      const local = view.getUint32(at + 42, true);
      const name = text(out.subarray(at + 46, at + 46 + nameLength));
      const data = local + 30 + nameLength;
      files[name] = text(out.subarray(data, data + size));
      expect(view.getUint32(at + 16, true)).toBe(crc32(out.subarray(data, data + size)));
      at += 46 + nameLength;
    }
    expect(files).toEqual({ "a/b.json": "{}", "é.txt": "héllo" });
  });

  test("an empty zip is just the end record", () => {
    expect(zip({}).length).toBe(22);
  });
});
