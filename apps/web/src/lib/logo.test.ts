import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOGO_COLORS, logoShapes, logoSvg } from "@sequill/ui/utils/logo.ts";

// The gray ladder is the web app's own; the pastels are the shared UI's.
const tokens = [
  join(import.meta.dir, "..", "app", "globals.css"),
  join(import.meta.dir, "..", "..", "..", "..", "packages", "ui", "src", "styles", "globals.css"),
]
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");
const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1];

describe("logo", () => {
  test("uses the Pastel Noir token colours", () => {
    expect({ ...LOGO_COLORS } as Record<string, string>).toEqual({
      ground: token("gray-950")!,
      peach: token("peach")!,
      butter: token("butter")!,
      mint: token("mint")!,
      sky: token("sky")!,
      rose: token("rose")!,
      ink: token("gray-100")!,
    });
  });

  test("draws the full mark, the one every icon size uses", () => {
    // Two disks and the nib, then the nib's hole and slit cut in the ground colour.
    expect(logoShapes().map((s) => s.fill)).toEqual([
      LOGO_COLORS.peach,
      LOGO_COLORS.butter,
      LOGO_COLORS.mint,
      LOGO_COLORS.ground,
      LOGO_COLORS.ground,
    ]);
    for (const shape of logoShapes()) expect(logoSvg()).toContain(`<path d="${shape.d}"`);
  });

  test("writes a standalone SVG, with or without its ground tile", () => {
    const svg = logoSvg();
    expect(svg).toStartWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">');
    expect(svg).toContain(`<rect width="512" height="512" rx="112" fill="${LOGO_COLORS.ground}"/>`);
    expect(logoSvg({ ground: false })).not.toContain("<rect");
  });
});
