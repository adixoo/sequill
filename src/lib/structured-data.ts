/**
 * schema.org JSON-LD for the site's pages, so search engines and AI tools can
 * tell what the app is, who makes it and which outside pages belong to it
 * (source code, Product Hunt, what it is built on, the database course).
 * Validate changes at https://validator.schema.org/.
 */
import {
  APP_ALT_NAMES,
  APP_NAME,
  APP_TAGLINE,
  BUILT_ON,
  DESKTOP_REPO,
  LEARN_URL,
  MAKER,
  PRODUCT_HUNT,
  SEO_KEYWORDS,
  WEB_REPO_URL,
} from "./constants";
import type { DesktopRelease } from "./releases";

type JsonLdNode = Record<string, unknown>;

/** A JSON-LD document: its nodes in one graph, which link to each other by `@id`. */
export interface JsonLdGraph {
  "@context": "https://schema.org";
  "@graph": JsonLdNode[];
}

const graph = (...nodes: JsonLdNode[]): JsonLdGraph => ({
  "@context": "https://schema.org",
  "@graph": nodes,
});

const at = (origin: URL, path: string) => new URL(path, origin).href;
const ref = (id: string) => ({ "@id": id });
const FREE = { "@type": "Offer", price: "0", priceCurrency: "USD" };
const CATEGORY = "DeveloperApplication";
/** Search names and keywords, shared by the site and both apps. */
const NAMES = { alternateName: [...APP_ALT_NAMES], keywords: SEO_KEYWORDS.join(", ") };

const ids = (origin: URL) => ({
  maker: at(origin, "/#maker"),
  website: at(origin, "/#website"),
  webApp: at(origin, "/#app"),
  desktopApp: at(origin, "/download#app"),
});

const maker = (origin: URL): JsonLdNode => ({
  "@type": "Organization",
  "@id": ids(origin).maker,
  name: MAKER.name,
  url: MAKER.url,
});

/** The landing page: the site, the web app, its source code and the questions answered on it. */
export function homeJsonLd(origin: URL, questions: readonly [string, string][]): JsonLdGraph {
  const id = ids(origin);
  return graph(
    maker(origin),
    {
      "@type": "WebSite",
      "@id": id.website,
      url: at(origin, "/"),
      name: APP_NAME,
      ...NAMES,
      description: APP_TAGLINE,
      publisher: ref(id.maker),
    },
    {
      "@type": "WebApplication",
      "@id": id.webApp,
      name: APP_NAME,
      ...NAMES,
      description: `${APP_TAGLINE}. Open, browse and edit SQLite databases with nothing uploaded.`,
      url: at(origin, "/app"),
      applicationCategory: CATEGORY,
      operatingSystem: "Any",
      browserRequirements: "Requires WebAssembly and the Origin Private File System.",
      isAccessibleForFree: true,
      offers: FREE,
      creator: ref(id.maker),
      isBasedOn: [BUILT_ON.sqliteWasm, BUILT_ON.opfs],
      sameAs: [PRODUCT_HUNT.pageUrl],
    },
    {
      "@type": "SoftwareSourceCode",
      name: `${APP_NAME} web app`,
      codeRepository: WEB_REPO_URL,
      programmingLanguage: "TypeScript",
      targetProduct: ref(id.webApp),
      author: ref(id.maker),
    },
    {
      "@type": "FAQPage",
      url: at(origin, "/"),
      isPartOf: ref(id.website),
      relatedLink: [LEARN_URL],
      mainEntity: questions.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
  );
}

/** The download page: the desktop app, its latest release when known, and its source code. */
export function downloadJsonLd(origin: URL, release: DesktopRelease | null): JsonLdGraph {
  const id = ids(origin);
  return graph(
    maker(origin),
    {
      "@type": "SoftwareApplication",
      "@id": id.desktopApp,
      name: `${APP_NAME} desktop`,
      keywords: NAMES.keywords,
      url: at(origin, "/download"),
      applicationCategory: CATEGORY,
      operatingSystem: "Windows, macOS, Linux",
      isAccessibleForFree: true,
      offers: FREE,
      creator: ref(id.maker),
      downloadUrl: DESKTOP_REPO.releasesUrl,
      ...(release && {
        softwareVersion: release.version,
        datePublished: release.publishedAt,
        releaseNotes: release.url,
      }),
    },
    {
      "@type": "SoftwareSourceCode",
      name: `${APP_NAME} desktop app`,
      codeRepository: DESKTOP_REPO.url,
      targetProduct: ref(id.desktopApp),
      author: ref(id.maker),
    },
  );
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so no text can close the tag. */
export const serializeJsonLd = (data: JsonLdGraph) => JSON.stringify(data).replace(/</g, "\\u003c");
