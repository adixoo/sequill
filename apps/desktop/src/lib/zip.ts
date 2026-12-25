/** Builds a .zip file in memory, with its files stored uncompressed. */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 checksum a zip entry carries. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Little-endian fields: [value, byte width]. */
function fields(...parts: [number, 2 | 4][]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, [, w]) => n + w, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [value, width] of parts) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += width;
  }
  return out;
}

const UTF8_NAMES = 0x0800;
const DOS_DATE_1980 = (1 << 5) | 1; // 1 January 1980: zips can't say "no date"

/**
 * A zip of `files` (path inside the zip → text), in the given order. Stored, not compressed:
 * shortcut: no ZIP64, so each file and the whole zip must stay under 4 GiB.
 */
export function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(text);
    // version, flags, method (0: stored), time, date, crc, sizes, name length, extra length
    const common = fields(
      [20, 2],
      [UTF8_NAMES, 2],
      [0, 2],
      [0, 2],
      [DOS_DATE_1980, 2],
      [crc32(data), 4],
      [data.length, 4],
      [data.length, 4],
      [name.length, 2],
      [0, 2],
    );
    const header = [fields([0x04034b50, 4]), common, name, data];
    // made by, then the common fields, comment length, disk, attributes, local header offset
    central.push(
      fields([0x02014b50, 4], [20, 2]),
      common,
      fields([0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]),
      name,
    );
    local.push(...header);
    offset += header.reduce((n, part) => n + part.length, 0);
  }
  const count = Object.keys(files).length;
  const centralSize = central.reduce((n, part) => n + part.length, 0);
  const end = fields(
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [count, 2],
    [count, 2],
    [centralSize, 4],
    [offset, 4],
    [0, 2],
  );
  const parts = [...local, ...central, end];
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
