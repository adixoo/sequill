"use client";

import dynamic from "next/dynamic";
import { APP_TAGLINE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { FigureName } from "./figure-drawing";

/*
 * Landing-page extras that nothing on first paint needs, loaded after hydration
 * in their own chunks. next/dynamic only splits when called from a Client
 * Component, which is why this file exists instead of dynamic() in the pages.
 */

/** Lenis smooth scrolling. */
export const SmoothScroll = dynamic(() => import("./smooth-scroll").then((m) => m.SmoothScroll), {
  ssr: false,
});
/** Reveals [data-reveal] tiles as they scroll in; content stays visible until it loads. */
export const ScrollReveal = dynamic(() => import("./scroll-reveal").then((m) => m.ScrollReveal), {
  ssr: false,
});
/** Prefetches the editor and the SQLite runtime once the page is idle. */
export const WarmEditor = dynamic(() => import("./warm-editor").then((m) => m.WarmEditor), {
  ssr: false,
});

// The hand-drawn arrow and note start hidden and draw on in view, so nothing is
// lost before motion loads; both come from one chunk.
export const Mark = dynamic(
  () => import("@sequill/ui/components/molecules/pastel/annotation.tsx").then((m) => m.Mark),
  { ssr: false },
);
export const Note = dynamic(
  () => import("@sequill/ui/components/molecules/pastel/annotation.tsx").then((m) => m.Note),
  { ssr: false },
);

const FigureDrawing = dynamic(() => import("./figure-drawing").then((m) => m.FigureDrawing), {
  ssr: false,
});

/**
 * An isometric line figure in its tile's own colours, for decoration. The box
 * holds its 5:4 shape until the drawing loads; size and place it with `className`.
 */
export function Figure({ name, className }: { name: FigureName; className?: string }) {
  return (
    <div aria-hidden className={cn("ln-figure", className)}>
      <FigureDrawing name={name} />
    </div>
  );
}

const MARQUEE_BAND = "ln-band py-6 lg:py-10";
const MARQUEE_LINE = <span className="ln-display pr-[0.6em]">{APP_TAGLINE}.</span>;

/** The tagline standing still, in the same box the moving row uses, until motion loads. */
function StillMarquee() {
  return (
    <div className={`${MARQUEE_BAND} w-full overflow-hidden whitespace-nowrap`}>{MARQUEE_LINE}</div>
  );
}

// Brings in motion's scroll and frame hooks, the largest script on the page.
const ScrollVelocityRow = dynamic(
  () => import("@/components/ui/scroll-based-velocity").then((m) => m.ScrollVelocityRow),
  { ssr: false, loading: StillMarquee },
);

/**
 * One slow line of the tagline across the full width; the page's signature move.
 * Scrolling speeds it up, and scrolling back up turns it round.
 */
export function Marquee() {
  return (
    <ScrollVelocityRow baseVelocity={2} className={MARQUEE_BAND}>
      {MARQUEE_LINE}
    </ScrollVelocityRow>
  );
}
