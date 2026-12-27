"use client";

import {
  cabinet,
  drawer,
  exploded,
  format,
  hub,
  laptop,
  loupe,
  query,
  terminal,
  vault,
} from "@lucasmarkes/hairline";
import { useEffect, useRef } from "react";

// From the plain entry: the library's React entry can't be tree-shaken, so it brings all 33 figures.
const FIGURES = {
  cabinet,
  drawer,
  exploded,
  format,
  hub,
  laptop,
  loupe,
  query,
  terminal,
  vault,
};

export type FigureName = keyof typeof FIGURES;

/** Draws one hairline figure. It answers the pointer, and plays by itself on touch screens. */
export function FigureDrawing({ name }: { name: FigureName }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const play = window.matchMedia("(hover: none)").matches;
    const figure = FIGURES[name](ref.current, { play });
    return () => figure.destroy();
  }, [name]);
  return <div ref={ref} />;
}
