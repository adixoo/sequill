"use client";

import { useEffect } from "react";
import { REDUCED_MOTION } from "@sequill/ui/constants/index.ts";
import { useMediaQuery } from "@sequill/ui/hooks/use-media-query.ts";

/** How quickly the page catches up with the wheel (0–1); lower is smoother. */
const LERP = 0.12;

/**
 * Lenis smooth scrolling for the landing page only. Lenis loads after first
 * paint, stays off for reduced motion (touch keeps native scrolling, its
 * default), and is torn down when the page unmounts, so /app and /vis never
 * scroll through it.
 */
export function SmoothScroll() {
  const still = useMediaQuery(REDUCED_MOTION);
  useEffect(() => {
    if (still) return;
    let lenis: import("lenis").default | undefined;
    let cancelled = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      lenis = new Lenis({ lerp: LERP, autoRaf: true, anchors: true, stopInertiaOnNavigate: true });
    });
    return () => {
      cancelled = true;
      lenis?.destroy();
    };
  }, [still]);
  return null;
}
