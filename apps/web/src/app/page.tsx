import Link from "next/link";
import { JsonLd } from "@/components/common/json-ld";
import { CapabilityShelf } from "@/components/landing/capability-shelf";
import { Cli } from "@/components/landing/cli";
import { CloseUps } from "@/components/landing/close-ups";
import { Closing, SiteFooter } from "@/components/landing/closing";
import { DesignStrip } from "@/components/landing/design-strip";
import { DesktopApp } from "@/components/landing/desktop-app";
import { Faq, QUESTIONS } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { Intro } from "@/components/landing/intro";
import { Figure, Marquee, ScrollReveal, SmoothScroll, WarmEditor } from "@/components/landing/lazy";
import { OrdersBoard } from "@/components/landing/orders-board";
import { Tile } from "@/components/landing/tile";
import type { Metadata } from "next";
import { canonical, siteOrigin } from "@/lib/site-url";
import { homeJsonLd } from "@/lib/structured-data";
import "@/components/landing/landing.css";
import "lenis/dist/lenis.css";

export const metadata: Metadata = { alternates: canonical("/") };

export default function Home() {
  return (
    <div id="top" className="ln flex min-h-dvh flex-col overflow-x-clip bg-canvas">
      <JsonLd data={homeJsonLd(siteOrigin(), QUESTIONS)} />
      <WarmEditor />
      <ScrollReveal />
      <SmoothScroll />
      <Hero />
      <main className="flex flex-1 flex-col gap-(--ln-gap) pt-(--ln-gap)">
        <Intro />

        <section id="editor" aria-labelledby="editor-title" className="scroll-mt-2">
          <div className="ln-board">
            <Tile tone="raised" className="col-span-2 lg:col-span-5" data-reveal>
              <h2 id="editor-title" className="ln-heading">
                The editor
              </h2>
              <Figure name="loupe" className="absolute inset-y-0 right-0 h-full max-xl:hidden" />
            </Tile>
            <Tile className="col-span-2 flex flex-col gap-4 lg:col-span-7" data-reveal>
              <p className="ln-statement max-w-[40ch]">
                A grid on top of the real database. Sort, filter and search run in SQLite; type over
                a cell to change it, or write SQL with autocomplete for your own tables.
              </p>
              <Link
                href="/app"
                className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
              >
                Open the editor
              </Link>
            </Tile>
          </div>
          <div className="mt-(--ln-gap) px-(--ln-margin)">
            <OrdersBoard />
          </div>
        </section>

        <Marquee />
        <CapabilityShelf />
        <DesignStrip />
        <CloseUps />
        <DesktopApp />
        <Cli />
        <Faq />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
