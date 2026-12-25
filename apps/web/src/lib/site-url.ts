/**
 * The deployed site's origin, for absolute links in share previews. Resolved at
 * build time, in this order:
 * 1. NEXT_PUBLIC_SITE_URL, when set (any host).
 * 2. On a Vercel production build, SITE_URL: the project also serves the old
 *    domains, and Vercel's own production address may be one of them.
 * 3. On a Vercel preview build, that preview's branch or deployment address.
 * Otherwise undefined, and Next.js falls back to localhost.
 * Vercel's variables: https://vercel.com/docs/environment-variables/system-environment-variables
 */

import { SITE_URL } from "./constants";

/** Build-time environment variables, such as `process.env`. */
export type SiteEnv = Readonly<Record<string, string | undefined>>;

/** Vercel gives bare hosts ("sequill.vercel.app"); share links need the scheme. */
const withScheme = (host: string) => (/^https?:\/\//.test(host) ? host : `https://${host}`);

export function resolveSiteUrl(env: SiteEnv): URL | undefined {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return new URL(withScheme(explicit));
  if (env.VERCEL_ENV === "production") return new URL(SITE_URL);
  const host = env.VERCEL_BRANCH_URL ?? env.VERCEL_URL;
  return host ? new URL(withScheme(host)) : undefined;
}

/**
 * The page's canonical address, always on the production domain: old domains and
 * preview builds still serve the site, and search engines credit this one.
 */
export const canonical = (path: string) => ({ canonical: new URL(path, SITE_URL).href });

/** The site's origin for the sitemap, robots.txt and structured data: always production, like the canonical links. */
export const siteOrigin = (): URL => new URL(SITE_URL);
