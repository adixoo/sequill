import { describe, expect, test } from "bun:test";
import { APP_ALT_NAMES, DESKTOP_REPO, WEB_REPO_URL } from "./constants";
import type { DesktopRelease } from "./releases";
import { downloadJsonLd, homeJsonLd, serializeJsonLd } from "./structured-data";

const origin = new URL("https://sequill.example");
const byType = (nodes: Record<string, unknown>[], type: string) =>
  nodes.find((node) => node["@type"] === type);

describe("homeJsonLd", () => {
  const data = homeJsonLd(origin, [["Is it free?", "Yes."]]);
  const nodes = data["@graph"];

  test("links the web app to its source code by id, on the given origin", () => {
    const app = byType(nodes, "WebApplication");
    const code = byType(nodes, "SoftwareSourceCode");
    expect(app?.["@id"]).toBe("https://sequill.example/#app");
    expect(app?.url).toBe("https://sequill.example/app");
    expect(code?.codeRepository).toBe(WEB_REPO_URL);
    expect(code?.targetProduct).toEqual({ "@id": app?.["@id"] });
  });

  test("gives the site and the web app their alternate names and keywords", () => {
    for (const type of ["WebSite", "WebApplication"]) {
      const node = byType(nodes, type);
      expect(node?.alternateName).toEqual([...APP_ALT_NAMES]);
      expect(node?.keywords).toContain("sqlite ai");
    }
  });

  test("turns each question into a Question with its answer", () => {
    expect(byType(nodes, "FAQPage")?.mainEntity).toEqual([
      {
        "@type": "Question",
        name: "Is it free?",
        acceptedAnswer: { "@type": "Answer", text: "Yes." },
      },
    ]);
  });
});

describe("downloadJsonLd", () => {
  const release: DesktopRelease = {
    version: "1.2.0",
    publishedAt: "2026-11-01T00:00:00Z",
    url: "https://github.com/adixoo/sequill-desktop/releases/tag/v1.2.0",
    notes: [],
    files: [],
  };

  test("names the latest release when it is known", () => {
    const app = byType(downloadJsonLd(origin, release)["@graph"], "SoftwareApplication");
    expect(app?.softwareVersion).toBe("1.2.0");
    expect(app?.releaseNotes).toBe(release.url);
    expect(app?.downloadUrl).toBe(DESKTOP_REPO.releasesUrl);
  });

  test("leaves the version out when GitHub could not be reached", () => {
    const app = byType(downloadJsonLd(origin, null)["@graph"], "SoftwareApplication");
    expect(app).not.toHaveProperty("softwareVersion");
  });
});

describe("serializeJsonLd", () => {
  test("escapes < so text cannot close the script tag", () => {
    const json = serializeJsonLd(homeJsonLd(origin, [["</script><b>", "x"]]));
    expect(json).not.toContain("<");
    expect(JSON.parse(json)["@graph"].at(-1).mainEntity[0].name).toBe("</script><b>");
  });
});
