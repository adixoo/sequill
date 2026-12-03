import { ArrowUpRight01Icon, Download01Icon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Icon } from "@/components/ui/icon";
import { ScrollVelocityRow } from "@/components/ui/scroll-based-velocity";
import {
  APP_NAME,
  APP_TAGLINE,
  BUILT_ON,
  DESKTOP_REPO,
  LEARN_URL,
  MAKER,
  PRODUCT_HUNT,
  WEB_REPO_URL,
} from "@/lib/constants";
import { WORDMARK_HEIGHTS, WORDMARK_TONES } from "@/lib/logo";
import { Shot, Tile } from "./tile";

/**
 * One slow line of the tagline across the full width; the page's signature move.
 * Scrolling speeds it up, and scrolling back up turns it round.
 */
export function Marquee() {
  return (
    <ScrollVelocityRow baseVelocity={2} className="ln-band py-6 lg:py-10">
      <span className="ln-display pr-[0.6em]">{APP_TAGLINE}.</span>
    </ScrollVelocityRow>
  );
}

/** The close: the action tile between two cropped flanks. */
export function Closing() {
  return (
    <section aria-labelledby="closing-title" className="ln-board">
      <Tile
        tone="picture"
        className="h-[120px] lg:col-span-2 lg:-ml-6 lg:h-[360px] lg:rounded-l-none"
      >
        <Shot
          src="vis-design.webp"
          sizes="(min-width: 1024px) 576px, 48vw"
          alt="A corner of the schema designer’s diagram."
          position="62% 30%"
        />
      </Tile>
      <Tile
        tone="mint"
        className="col-span-2 flex min-h-[300px] flex-col justify-center gap-5 max-lg:order-first lg:col-span-8 lg:h-[360px] lg:p-10"
      >
        <h2 id="closing-title" className="ln-heading">
          Open a database now
        </h2>
        <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href="/app"
            className="ln-press inline-flex h-12 items-center rounded-(--ln-radius) bg-gray-950 px-6 font-semibold text-gray-100 hover:bg-gray-800"
          >
            Open the editor
          </Link>
          <Link href="/vis" className="font-semibold underline underline-offset-4">
            or the schema designer
          </Link>
          <Link href="/download" className="font-semibold underline underline-offset-4">
            or get the desktop app
          </Link>
        </p>
        <p className="max-w-[52ch]">
          Pick a file, start an empty one or try the sample shop. There is nothing to install and no
          account to make. New to databases, or going further?{" "}
          <a
            href={LEARN_URL}
            rel="noreferrer"
            target="_blank"
            className="font-semibold underline underline-offset-4"
          >
            Learn them from beginner to advanced
          </a>
          .
        </p>
      </Tile>
      <Tile
        tone="picture"
        className="h-[120px] lg:col-span-2 lg:-mr-6 lg:h-[360px] lg:rounded-r-none"
      >
        <Shot
          src="editor-grid.webp"
          sizes="(min-width: 1024px) 576px, 48vw"
          alt="The editor’s sidebar listing the sample shop’s tables, views, indexes and triggers."
          position="0% 15%"
        />
      </Tile>
    </section>
  );
}

const WORDMARK = APP_NAME.toUpperCase().split(" ");

/** The landing page's own sections, listed in the footer's "This page" column. */
const LANDING_SECTIONS: [string, string][] = [
  ["#your-file", "Try your own file"],
  ["#desktop", "Desktop app and MCP"],
  ["#questions", "Questions"],
];

/**
 * The links and the credit line, then the name built from blocks as the page's
 * last word. `sections` lists the current page's own anchors.
 */
export function SiteFooter({ sections = LANDING_SECTIONS }: { sections?: [string, string][] }) {
  let n = 0;
  return (
    <footer className="ln-board mt-(--ln-gap) pb-(--ln-margin)">
      <nav
        aria-label="Footer"
        className="col-span-2 mt-12 grid grid-cols-2 gap-8 px-(--ln-pad) lg:col-span-12 lg:grid-cols-3 lg:gap-x-(--ln-gap) lg:gap-y-10"
      >
        <FooterColumn
          title="The tools"
          links={[
            ["/app", "Editor"],
            ["/vis", "Schema designer"],
            ["/download", "Desktop app"],
          ]}
        />
        <FooterColumn title="This page" links={sections} />
        <FooterColumn title="Learn" links={[[LEARN_URL, "Databases, beginner to advanced"]]} />
        <FooterColumn
          title="Source code"
          links={[
            [WEB_REPO_URL, "Web app on GitHub"],
            [DESKTOP_REPO.url, "Desktop app on GitHub"],
          ]}
        />
        <FooterColumn
          title="Built on"
          links={[
            [BUILT_ON.sqliteWasm, "SQLite WASM"],
            [BUILT_ON.opfs, "Origin Private File System"],
          ]}
        />
        <div className="flex flex-col gap-2">
          <p className="font-semibold">Runs in your browser</p>
          <p className="text-ink-soft">No server, no account. Works offline once loaded.</p>
          <span className="-ml-2.5">
            <ThemeToggle />
          </span>
          <Tile
            as={Link}
            href="/download"
            tone="mint"
            className="ln-press mt-1 flex min-h-12 items-center justify-between gap-2 px-3 py-2 font-semibold whitespace-nowrap lg:max-w-60"
          >
            Install app
            <Icon icon={Download01Icon} className="size-4 shrink-0" />
          </Tile>
        </div>
      </nav>

      <div className="col-span-2 mt-10 flex flex-wrap items-center justify-between gap-4 px-(--ln-pad) pb-(--ln-pad) lg:col-span-12">
        <p className="text-ink-soft">
          {APP_NAME}, built and maintained by{" "}
          <a
            href={MAKER.url}
            rel="noreferrer"
            target="_blank"
            className="font-semibold text-ink underline underline-offset-4"
          >
            {MAKER.name}
          </a>
          .{" "}
          <a
            href={MAKER.appsUrl}
            rel="noreferrer"
            target="_blank"
            className="font-semibold text-ink underline underline-offset-4"
          >
            More apps by {MAKER.name}
          </a>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <a href={PRODUCT_HUNT.url} rel="noopener noreferrer" target="_blank">
            <Image
              src={PRODUCT_HUNT.badgeUrl}
              alt={`${APP_NAME} - Private SQLite editor & visual schema designer. | Product Hunt`}
              width={PRODUCT_HUNT.badgeWidth}
              height={PRODUCT_HUNT.badgeHeight}
              unoptimized
            />
          </a>
          <a
            href="#top"
            className="ln-press inline-flex h-10 items-center rounded-(--ln-radius) bg-raised px-4 font-semibold"
          >
            Back to top
          </a>
        </div>
      </div>
      <div
        role="img"
        aria-label={APP_NAME}
        className="col-span-2 flex flex-col gap-1 lg:col-span-12 lg:flex-row"
      >
        {WORDMARK.map((word) => (
          <div key={word} className="flex h-[15svh] items-end gap-1 lg:h-[34svh] lg:flex-1">
            {word.split("").map((letter) => {
              const i = n++;
              return (
                <span
                  key={i}
                  aria-hidden
                  className="ln-display flex flex-1 items-end justify-center overflow-hidden rounded-(--ln-radius) pb-[0.08em] text-(--on-accent) max-lg:text-[min(12vw,9svh)]"
                  style={{
                    background: `var(--${WORDMARK_TONES[i % WORDMARK_TONES.length]})`,
                    height: `${WORDMARK_HEIGHTS[i % WORDMARK_HEIGHTS.length] * 100}%`,
                  }}
                >
                  {letter}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-semibold">{title}</p>
      <ul className="flex flex-col gap-1.5">
        {links.map(([href, label]) => (
          <li key={href}>
            {href.startsWith("http") ? (
              <a
                href={href}
                rel="noreferrer"
                target="_blank"
                className="text-ink-soft hover:text-ink"
              >
                {label}
                <Icon icon={ArrowUpRight01Icon} className="ml-1 inline size-3.5 align-[-0.1em]" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link href={href} className="text-ink-soft hover:text-ink">
                {label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
