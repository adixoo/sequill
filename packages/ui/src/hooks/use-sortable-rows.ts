import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** How close (px) to the edge of the scrolling panel a drag starts scrolling it, and how fast (px per frame). */
const SCROLL_EDGE = 28;
const SCROLL_STEP = 6;

interface Drag {
  from: number;
  to: number;
  /** Pointer position at the start and now. */
  startY: number;
  y: number;
  rowHeight: number;
  scroller: Element | null;
  startScroll: number;
}

function scrollParent(el: Element): Element | null {
  let parent = el.parentElement;
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) {
    parent = parent.parentElement;
  }
  return parent;
}

/**
 * Lets people reorder a list of equally tall `<li>` rows: drag a row's handle (mouse, pen or
 * touch) and the others make room, or focus the handle and press the arrow keys. `onMove`
 * runs once per drop or key press; Escape cancels a drag.
 */
export function useSortableRows(count: number, onMove: (from: number, to: number) => void) {
  const drag = useRef<Drag | null>(null);
  const [view, setView] = useState<{
    from: number;
    to: number;
    offset: number;
    rowHeight: number;
  } | null>(null);

  const update = () => {
    const d = drag.current;
    if (!d) return;
    const moved = d.y - d.startY + (d.scroller?.scrollTop ?? 0) - d.startScroll;
    const offset = Math.min(
      Math.max(moved, -d.from * d.rowHeight),
      (count - 1 - d.from) * d.rowHeight,
    );
    d.to = d.from + Math.round(offset / d.rowHeight);
    setView({ from: d.from, to: d.to, offset, rowHeight: d.rowHeight });
  };
  const stop = () => {
    drag.current = null;
    setView(null);
  };

  // The pointer can rest at the edge without moving, so scrolling runs on its own.
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  });
  const dragging = view !== null;
  useEffect(() => {
    if (!dragging) return;
    let frame = requestAnimationFrame(function tick() {
      frame = requestAnimationFrame(tick);
      const d = drag.current;
      if (!d?.scroller) return;
      const { top, bottom } = d.scroller.getBoundingClientRect();
      const before = d.scroller.scrollTop;
      if (d.y < top + SCROLL_EDGE && d.to > 0) d.scroller.scrollTop -= SCROLL_STEP;
      else if (d.y > bottom - SCROLL_EDGE && d.to < count - 1) d.scroller.scrollTop += SCROLL_STEP;
      if (d.scroller.scrollTop !== before) updateRef.current();
    });
    // On the window, so a dialog around the list doesn't take the key first and close.
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      stop();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [dragging, count]);

  const handleProps = (index: number) => ({
    "data-sort-handle": index,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const row = e.currentTarget.closest("li");
      if (e.button !== 0 || !row) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const scroller = scrollParent(row);
      drag.current = {
        from: index,
        to: index,
        startY: e.clientY,
        y: e.clientY,
        rowHeight: row.offsetHeight,
        scroller,
        startScroll: scroller?.scrollTop ?? 0,
      };
      update();
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!drag.current) return;
      drag.current.y = e.clientY;
      update();
    },
    onPointerUp: () => {
      const d = drag.current;
      stop();
      if (d && d.to !== d.from) onMove(d.from, d.to);
    },
    onPointerCancel: stop,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (drag.current || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      const to = index + (e.key === "ArrowUp" ? -1 : 1);
      if (to < 0 || to >= count) return;
      onMove(index, to);
      // Focus follows the moved row, whose node React may have reused or moved.
      const list = e.currentTarget.closest("ul, ol");
      requestAnimationFrame(() =>
        list?.querySelector<HTMLElement>(`[data-sort-handle="${to}"]`)?.focus(),
      );
    },
  });

  /** How far (px) a row is moved while dragging: the dragged one follows the pointer, others make room. */
  const offsetOf = (index: number): number => {
    if (!view) return 0;
    const { from, to, offset, rowHeight } = view;
    if (index === from) return offset;
    if (index > from && index <= to) return -rowHeight;
    if (index < from && index >= to) return rowHeight;
    return 0;
  };

  return { handleProps, offsetOf, dragged: view?.from ?? null, target: view?.to ?? null };
}
