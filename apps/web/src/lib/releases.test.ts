import { describe, expect, test } from "bun:test";
import { filesFor, latestDesktopRelease, parseRelease, releaseNotes } from "./releases";

const asset = (name: string, size = 1000) => ({
  name,
  size,
  browser_download_url: `https://github.com/o/r/releases/download/desktop-v1.1.0/${name}`,
});

/** The shape of one release in GitHub's /releases answer, trimmed to what the page reads. */
const RELEASE = {
  tag_name: "desktop-v1.1.0",
  html_url: "https://github.com/o/r/releases/tag/desktop-v1.1.0",
  published_at: "2026-11-17T09:26:39Z",
  body: "\n### Minor Changes\n\n- f969eda: Editor tabs get a `right-click` menu.\n\n",
  assets: [
    asset("Sequill-1.1.0-1.x86_64.rpm"),
    asset("Sequill_1.1.0_aarch64.dmg"),
    asset("Sequill_1.1.0_amd64.AppImage"),
    asset("Sequill_1.1.0_amd64.deb"),
    asset("Sequill_1.1.0_x64-setup.exe", 5624680),
    asset("Sequill_1.1.0_x64.dmg"),
    asset("Sequill_1.1.0_x64_en-US.msi"),
    asset("Sequill_aarch64.app.tar.gz"),
    asset("Sequill_x64.app.tar.gz"),
  ],
};

describe("parseRelease", () => {
  test("keeps the version, date, notes and the installable files in display order", () => {
    const release = parseRelease(RELEASE);
    expect(release.version).toBe("1.1.0");
    expect(release.publishedAt).toBe("2026-11-17T09:26:39Z");
    expect(release.notes).toEqual([
      { title: "Minor Changes", items: ["Editor tabs get a right-click menu."] },
    ]);
    expect(release.files.map((f) => f.name)).toEqual([
      "Sequill_1.1.0_x64-setup.exe",
      "Sequill_1.1.0_x64_en-US.msi",
      "Sequill_1.1.0_aarch64.dmg",
      "Sequill_1.1.0_x64.dmg",
      "Sequill_1.1.0_amd64.AppImage",
      "Sequill_1.1.0_amd64.deb",
      "Sequill-1.1.0-1.x86_64.rpm",
    ]);
    expect(release.files[0]).toMatchObject({ os: "windows", label: "Installer", size: 5624680 });
  });

  test("skips malformed assets and offers nothing for a release without installers", () => {
    const release = parseRelease({ ...RELEASE, assets: [{ name: "x.exe" }, asset("notes.txt")] });
    expect(release.files).toEqual([]);
  });

  test("only strips the desktop tag prefix", () => {
    expect(parseRelease({ ...RELEASE, tag_name: "desktop-v2.0.0-rc.1" }).version).toBe(
      "2.0.0-rc.1",
    );
  });

  test("rejects a response that is not a release", () => {
    expect(() => parseRelease({ message: "API rate limit exceeded" })).toThrow();
    expect(() => parseRelease(null)).toThrow();
  });
});

describe("latestDesktopRelease", () => {
  const entry = (tag: string, publishedAt: string, extra = {}) => ({
    ...RELEASE,
    tag_name: tag,
    published_at: publishedAt,
    ...extra,
  });

  test("picks the newest published desktop release, whatever other releases surround it", () => {
    const list = [
      entry("cli-v1.0.4", "2026-12-03T00:00:00Z"),
      entry("cli-v1.0.3", "2026-12-02T00:00:00Z"),
      entry("desktop-v1.2.7", "2026-12-01T00:00:00Z"),
      entry("desktop-v1.2.6", "2026-11-01T00:00:00Z"),
    ];
    expect(latestDesktopRelease(list)).toBe(list[2]);
    expect(latestDesktopRelease([...list].reverse())).toBe(list[2]);
  });

  test("skips drafts and pre-releases", () => {
    const list = [
      entry("desktop-v1.3.0", "2026-12-05T00:00:00Z", { draft: true }),
      entry("desktop-v1.3.0-beta.0", "2026-12-04T00:00:00Z", { prerelease: true }),
      entry("desktop-v1.2.7", "2026-12-01T00:00:00Z"),
    ];
    expect(latestDesktopRelease(list)).toBe(list[2]);
  });

  test("is null while no desktop release exists", () => {
    expect(latestDesktopRelease([entry("cli-v1.0.3", "2026-12-02T00:00:00Z")])).toBeNull();
    expect(latestDesktopRelease([entry("v1.2.7", "2026-12-02T00:00:00Z")])).toBeNull();
    expect(latestDesktopRelease([])).toBeNull();
  });

  test("rejects a response that is not a list", () => {
    expect(() => latestDesktopRelease({ message: "Not Found" })).toThrow();
  });
});

describe("releaseNotes", () => {
  test("joins continued lines and strips hashes and inline Markdown", () => {
    const body = [
      "### Patch Changes",
      "- 1a2b3c4: Fixes **paging** in",
      "  the [grid](https://x.y).",
      "* Second item",
      "### Empty",
      "",
    ].join("\r\n");
    expect(releaseNotes(body)).toEqual([
      { title: "Patch Changes", items: ["Fixes paging in the grid.", "Second item"] },
    ]);
  });

  test("keeps a plain paragraph under an untitled group", () => {
    expect(releaseNotes("Just a fix.")).toEqual([{ title: "", items: ["Just a fix."] }]);
  });

  test("an empty body has no notes", () => {
    expect(releaseNotes("")).toEqual([]);
  });
});

describe("filesFor", () => {
  test("returns the recommended file first and the others after it", () => {
    const { main, others } = filesFor(parseRelease(RELEASE).files, "mac");
    expect(main?.label).toBe("Apple silicon");
    expect(others.map((f) => f.label)).toEqual(["Intel"]);
  });

  test("has no main file for a system the release doesn't cover", () => {
    expect(filesFor([], "linux").main).toBeUndefined();
  });
});
