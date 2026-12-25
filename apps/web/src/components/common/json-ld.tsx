import { type JsonLdGraph, serializeJsonLd } from "@/lib/structured-data";

/** Structured data for the page. A plain script tag: it is data, not code to load (per the Next.js JSON-LD guide). */
export function JsonLd({ data }: { data: JsonLdGraph }) {
  // Safe: serializeJsonLd escapes "<", so the content can't end the script tag.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
