import type { MetadataRoute } from "next";
import { SITE_PAGES } from "@/lib/constants";
import { siteOrigin } from "@/lib/site-url";

export const dynamic = "force-static";

/** One sitemap.xml for the whole site; it is small enough that an index would only add a hop. */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin(process.env);
  return SITE_PAGES.map((path) => ({ url: new URL(path, origin).href }));
}
