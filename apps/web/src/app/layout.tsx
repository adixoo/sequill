import type { Metadata, Viewport } from "next";
import { Caveat, DM_Sans, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { Providers } from "@/components/providers";
import { APP_DESCRIPTION, APP_NAME, CLOUDFLARE_ANALYTICS, SEO_KEYWORDS } from "@/lib/constants";
import { resolveSiteUrl } from "@/lib/site-url";
import "./globals.css";

// Only the weights the UI uses (font-normal/medium/semibold/bold and the CSS in
// globals.css and landing.css); Google then serves each file trimmed to them.
// Add a weight here before using it, or the browser fakes it from the nearest one.
const dmSans = DM_Sans({
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  subsets: ["latin"],
});
// Mono and Caveat aren't on the landing's first screen, so they aren't preloaded:
// on slow networks the preloads would compete with the hero picture (its LCP).
const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  preload: false,
});
const caveat = Caveat({
  weight: "400",
  variable: "--font-caveat",
  subsets: ["latin"],
  preload: false,
});

/**
 * Puts the saved theme on <html> before the first paint, so there is no flash. Same key and
 * classes as `lib/theme.ts` in the shared UI, which takes over once the page runs.
 */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme")==="light"?"light":"dark"}catch(e){var t="dark"}document.documentElement.classList.add(t);document.documentElement.style.colorScheme=t`;

const TITLE = `${APP_NAME} · SQLite editor app in your browser`;

const SITE_URL = resolveSiteUrl(process.env);

export const metadata: Metadata = {
  ...(SITE_URL && { metadataBase: SITE_URL }),
  title: { default: TITLE, template: `%s · ${APP_NAME}` },
  description: APP_DESCRIPTION,
  keywords: [...SEO_KEYWORDS],
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  // The share image itself comes from app/opengraph-image.tsx.
  openGraph: { type: "website", siteName: APP_NAME, title: TITLE, description: APP_DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: APP_DESCRIPTION },
};

export const viewport: Viewport = {
  // The on-screen keyboard shrinks the page instead of covering it, so drawer fields stay in view.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f8" },
    { media: "(prefers-color-scheme: dark)", color: "#202020" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${jetbrainsMono.variable} ${caveat.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        {/* Inline, so it runs before anything is painted; next/script would load it with the bundle. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Providers>{children}</Providers>
        <Script
          src={CLOUDFLARE_ANALYTICS.scriptUrl}
          data-cf-beacon={JSON.stringify({ token: CLOUDFLARE_ANALYTICS.token })}
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}
