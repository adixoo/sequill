"use client";

/**
 * Rows that loop sideways and speed up (and turn round) with the page's scroll.
 * Adapted from Magic UI's Scroll Based Velocity
 * (https://magicui.design/docs/components/scroll-based-velocity): `m.div` for
 * the app's strict LazyMotion, and a still row for reduced motion.
 */
import {
  m,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
} from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** The fastest a row goes, as a multiple of its base speed added on top of it. */
const MAX_BOOST = 5;
/** Scroll speed (px/s) that gives the full boost. */
const FULL_BOOST_SCROLL = 1000;
const VELOCITY_SPRING = { damping: 50, stiffness: 400 } as const;

/** One looping row that scrolling speeds up and turns round. */
export function ScrollVelocityRow({
  children,
  baseVelocity,
  className,
}: {
  children: ReactNode;
  /** Speed at rest, in percent of one copy's width per second. */
  baseVelocity: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(1);
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const scrollSpeed = useSpring(useVelocity(scrollY), VELOCITY_SPRING);
  const baseX = useMotionValue(0);
  const unitWidth = useMotionValue(0);
  const directionRef = useRef(1);
  const inViewRef = useRef(true);

  useEffect(() => {
    const container = containerRef.current;
    const block = blockRef.current;
    if (!container || !block) return;

    // Enough copies to cover the row twice over, so the loop never shows a gap.
    const measure = () => {
      const width = block.scrollWidth;
      unitWidth.set(width);
      setCopies(width > 0 ? Math.max(3, Math.ceil(container.offsetWidth / width) + 2) : 1);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(container);
    resize.observe(block);
    const view = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting;
    });
    view.observe(container);
    return () => {
      resize.disconnect();
      view.disconnect();
    };
  }, [children, unitWidth]);

  const x = useTransform(() => `${-wrap(0, unitWidth.get() || 1, baseX.get())}px`);

  useAnimationFrame((_, delta) => {
    if (reducedMotion || !inViewRef.current) return;
    const speed = scrollSpeed.get();
    const boost = Math.min(MAX_BOOST, (Math.abs(speed) / FULL_BOOST_SCROLL) * MAX_BOOST);
    // Scrolling up turns the row round; it keeps that way until the scroll turns again.
    if (boost > 0.1) directionRef.current = speed < 0 ? -1 : 1;
    const pixelsPerSecond = (unitWidth.get() * baseVelocity) / 100;
    baseX.set(baseX.get() + directionRef.current * pixelsPerSecond * (1 + boost) * (delta / 1000));
  });

  return (
    <div ref={containerRef} className={cn("w-full overflow-hidden whitespace-nowrap", className)}>
      <m.div
        className="inline-flex transform-gpu items-center will-change-transform select-none"
        style={{ x }}
      >
        {Array.from({ length: copies }, (_, i) => (
          <div
            key={i}
            ref={i === 0 ? blockRef : null}
            aria-hidden={i !== 0 || undefined}
            className="inline-flex shrink-0 items-center"
          >
            {children}
          </div>
        ))}
      </m.div>
    </div>
  );
}
