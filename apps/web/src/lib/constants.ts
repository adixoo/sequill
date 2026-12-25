/** App-wide constants. Values used in more than one place live here. */

export const APP_NAME = "SequillDB";
/** The big lettered wordmarks on the landing page show the name without "DB". */
export const APP_WORDMARK = "Sequill";
export const APP_TAGLINE = "Your SQLite files, edited right in the browser";
/** The site's meta description, also the web app's description in structured data. Keep it under ~155 characters. */
export const APP_DESCRIPTION =
  "Open a .sqlite or .db file in your browser to edit it, query it or redesign its tables. It stays on your device, and the app works offline after one visit.";
/** The production site. The sitemap, robots.txt and structured data use it when the build has no address of its own (see lib/site-url.ts). */
export const SITE_URL = "https://sequilldb.app";
/** Where the app lived before the move to SITE_URL; databases saved there stay in that site's browser storage. */
export const OLD_SITE_URL = "https://sequill.adibitz.com";
/** Old addresses that still serve the app: there the banner says we are moving, not that we moved. */
export const OLD_SITE_HOSTS = ["sequill.adibitz.com", "sequill.vercel.app"] as const;
/** When the old addresses start redirecting to SITE_URL; databases still saved there can't be opened after it. */
export const OLD_SITE_REDIRECT_DATE = "1 February 2027";
/** The page on SITE_URL that receives databases moved from an old domain. */
export const MOVE_PATH = "/move";
/** The site that took the Sequill name, the reason for the move. */
export const TAKEN_NAME_URL = "https://sequill.app/";
/** Other names people search for the app by, given to search engines as alternate names in structured data. */
export const APP_ALT_NAMES = [
  "Sequill",
  "Sequill DB",
  "Sequill app",
  "Sequill SQLite",
  "Sequill AI",
] as const;
/** Search keywords, in the keywords meta tag and structured data only: never as hidden page text, which search engines penalise. */
export const SEO_KEYWORDS = [
  "sequilldb",
  "sequilldb app",
  "sequill",
  "sequill db",
  "sequill db app",
  "sequill app",
  "sequill sqlite editor",
  "sequill sqlite",
  "sequill ai",
  "sequill.ai",
  "sqlite ai",
  "sqlite browser ai",
  "sqlite ai browser",
  "sqlite ai assistant",
  "sqlite mcp server",
  "sqlite mcp for claude",
  "sqlite editor",
  "sqlite editor online",
  "online sqlite editor",
  "sqlite browser",
  "sqlite browser online",
  "sqlite viewer",
  "sqlite viewer online",
  "open sqlite file in browser",
  "edit sqlite database",
  "sqlite gui",
  "sqlite database editor",
  "offline sqlite editor",
  "sqlite schema designer",
  "sqlite er diagram",
  "sqlite wasm",
  "db browser for sqlite alternative",
] as const;
/** The indexable pages, listed in the sitemap. */
export const SITE_PAGES = ["/", "/app", "/vis", "/download"] as const;
/** Who builds and maintains the app, credited in the landing page footer with a link to their other apps. */
export const MAKER = {
  name: "adibitz",
  url: "https://adibitz.com",
  appsUrl: "https://adibitz.com/apps",
} as const;
/** A course on databases, from beginner to advanced, linked from the landing page. */
export const LEARN_URL = "https://database.adibitz.com/";
/** The Product Hunt listing and its featured badge, shown in the landing page footer. */
export const PRODUCT_HUNT = {
  url: "https://www.producthunt.com/products/sequill?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-sequill-2",
  /** The listing without the badge's tracking, for structured data. */
  pageUrl: "https://www.producthunt.com/products/sequill",
  badgeUrl:
    "https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1299860&theme=dark&t=1793516957452",
  badgeWidth: 250,
  badgeHeight: 54,
} as const;
/** What the web app is built on, linked from the site footer and named in its structured data. */
export const BUILT_ON = {
  sqliteWasm: "https://sqlite.org/wasm/doc/trunk/index.md",
  opfs: "https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system",
} as const;
/** The repository (web app, desktop app, CLI), linked from the site footer. */
export const WEB_REPO_URL = "https://github.com/adixoo/sequill";
/**
 * The desktop app's releases. They share the repository with the other apps, so they are told
 * apart by their `desktop-v<version>` tag, and the repository's "latest" release (the CLI's) is
 * never used for them. The download page reads the release list from the GitHub API at build
 * time (100 is the API's page size; a run of CLI releases that long would hide the desktop one).
 */
export const DESKTOP_REPO = {
  url: `${WEB_REPO_URL}/tree/master/apps/desktop`,
  tagPrefix: "desktop-v",
  releasesUrl: `${WEB_REPO_URL}/releases?q=desktop-v&expanded=true`,
  allReleasesUrl: `${WEB_REPO_URL}/releases?q=desktop-v&expanded=true`,
  releasesApi: "https://api.github.com/repos/adixoo/sequill/releases?per_page=100",
} as const;
/** The command-line app and its one-line installers, shown on the landing page. Its releases are the repository's "latest" one. */
export const CLI_REPO = {
  url: `${WEB_REPO_URL}/tree/master/apps/cli`,
  releasesUrl: `${WEB_REPO_URL}/releases/latest`,
  installWindows:
    "irm https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.ps1 | iex",
  installUnix:
    "curl -fsSL https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.sh | sh",
} as const;
/** Cloudflare Web Analytics beacon, loaded on every page by the root layout. */
export const CLOUDFLARE_ANALYTICS = {
  scriptUrl: "https://static.cloudflareinsights.com/beacon.min.js",
  token: "628b710cbe5845818d94afeb26e8aa96",
} as const;

/** The service worker, built into the export by `serwist build` (serwist.config.mjs). */
export const SERVICE_WORKER_URL = "/sw.js";

/** SQLite WASM runtime copied into public/ by scripts/copy-sqlite-wasm.ts. */
export const SQLITE_RUNTIME_URL = "/sqlite/index.mjs";
export const SQLITE_WASM_URL = "/sqlite/sqlite3.wasm";

/**
 * OPFS SAHPool VFS settings. The directory keeps our files apart from other apps on the origin.
 * It keeps the app's earlier name on purpose: renaming it would orphan databases already saved.
 */
export const VFS_NAME = "opfs-sahpool";
export const VFS_DIRECTORY = ".pastel-sqlite";
/** Each database needs a few pool slots (db + journal + temp files). */
export const VFS_SLOTS_PER_DB = 3;
export const VFS_MIN_CAPACITY = 8;

/**
 * Windows of the app (tabs, the installed app) hand the database files to each other over
 * this BroadcastChannel. A window that can't get them asks the holder and retries; the
 * holder may be finishing a write, so allow a few seconds.
 */
export const STORAGE_CHANNEL = "sequill-storage";
export const STORAGE_RETRY_MS = 250;
export const STORAGE_RETRIES = 40;

/** Catalog database that maps file ids to display names, sizes and timestamps. */
export const CATALOG_PATH = "/__catalog.sqlite3";
export const DB_FILE_PREFIX = "/db-";
export const DB_FILE_SUFFIX = ".sqlite3";

/** Accepted extensions when opening a database file. */
export const DB_FILE_ACCEPT = ".sqlite,.sqlite3,.db,.db3,.s3db,.sl3";

/** Column alias for the rowid we select alongside table columns to identify rows. */
export const ROWID_ALIAS = "__sbe_rowid";
export const ROWID_CANDIDATES = ["rowid", "_rowid_", "oid"] as const;

/** localStorage keys of the site itself; the editor's are in the shared UI's constants. */
export const STORAGE_KEYS = {
  /** Whether the "we moved" banner is folded down to its pill. */
  moveBannerCollapsed: "sbe:move-banner-collapsed",
  /** Whether the "we moved" banner was closed for good (on SITE_URL only). */
  moveBannerDismissed: "sbe:move-banner-dismissed",
  /** Set on an old domain once its databases were moved to SITE_URL; it then redirects there. */
  movedToNewSite: "sbe:moved-to-new-site",
} as const;

/** Media query for users who asked the OS for less motion. */
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
