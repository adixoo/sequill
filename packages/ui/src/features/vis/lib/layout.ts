/** Automatic left-to-right layout for the schema diagram (dagre). */
import type { Side, Point } from "@sequill/ui/types/features/vis/lib/layout.ts";
import type { ColumnKeys } from "@sequill/ui/types/lib/sqlite/types.ts";
import { columnMarks } from "@sequill/ui/utils/data/column-marks.ts";
import dagre from "@dagrejs/dagre";

/** A card's narrowest width; cards grow to fit long names and types, up to TABLE_MAX_WIDTH. */
export const TABLE_WIDTH = 248;
export const TABLE_MAX_WIDTH = 480;
export const TABLE_HEADER_HEIGHT = 40;
export const TABLE_ROW_HEIGHT = 28;

export function tableHeight(columnCount: number): number {
  return TABLE_HEADER_HEIGHT + Math.max(1, columnCount) * TABLE_ROW_HEIGHT + 8;
}

// Average glyph widths (px) at the card's font sizes: names in DM Sans 13px, types in JetBrains Mono 11px (compact --text-small).
const NAME_CHAR = 7.3;
const TITLE_CHAR = 7.7;
const TYPE_CHAR = 6.6;
/** Row padding, key icon, the gaps around the name and room to breathe before the type. */
const ROW_CHROME = 62;
/** A key or index icon after the name, with its gap. */
const MARK = 20;
/** Header padding, table icon, gaps and the column count. */
const HEADER_CHROME = 80;
const KIND_BADGE = 56;

/**
 * Width of a table's card: wide enough for its longest row and its name.
 * shortcut: estimates text from character counts, not font metrics; measure with canvas if cards misfit.
 */
export function tableWidth(table: {
  name: string;
  kind: string;
  columns: (ColumnKeys & { name: string; type: string })[];
}): number {
  const row = Math.max(
    0,
    ...table.columns.map(
      (c) =>
        c.name.length * NAME_CHAR +
        (c.type || "any").length * TYPE_CHAR +
        Math.max(0, columnMarks(c).length - 1) * MARK,
    ),
  );
  const badge = table.kind === "view" || table.kind === "virtual" ? KIND_BADGE : 0;
  const header = table.name.length * TITLE_CHAR + HEADER_CHROME + badge;
  const width = Math.max(row + ROW_CHROME, header);
  return Math.round(Math.min(TABLE_MAX_WIDTH, Math.max(TABLE_WIDTH, width)));
}

type Link = { source: string; target: string };
type Card = { id: string; columns: number; width: number };
/** Cards placed relative to the block's own corner. */
interface Block {
  at: Record<string, Point>;
  width: number;
  height: number;
}

/** Width to height of a typical canvas: layouts aim for this shape, so they fit at the largest zoom. */
const SCREEN = 1.6;
const CARD_GAP = 40;
const GROUP_GAP = 80;
const LINK_GAP = 120;
/** From this many tables linked only to one table, half of them go to its other side. */
const HUB = 6;

const spread = (b: { width: number; height: number }) => Math.max(b.width / SCREEN, b.height);

/** Blocks are placed on columns this wide; the narrowest card and its gap take exactly four. */
const STEP = (TABLE_WIDTH + CARD_GAP) / 4;

/**
 * Puts each block at the highest free spot, on a canvas as wide as fills the screen best.
 * Sizes include the gap to the next block.
 */
function pack(blocks: Block[]): Record<string, Point> {
  const span = (b: Block) => Math.ceil(b.width / STEP);
  let best: Block | null = null;
  for (let count = Math.max(1, ...blocks.map(span)); ; count += 2) {
    const width = count * STEP;
    if (best && width / SCREEN > spread(best)) return best.at;
    const tops = Array<number>(count).fill(0);
    const at: Record<string, Point> = {};
    for (const block of blocks) {
      let column = 0;
      let top = Infinity;
      for (let i = 0; i + span(block) <= count; i++) {
        const free = Math.max(...tops.slice(i, i + span(block)));
        if (free < top) [column, top] = [i, free];
      }
      tops.fill(top + block.height, column, column + span(block));
      for (const [id, p] of Object.entries(block.at)) {
        at[id] = { x: column * STEP + p.x, y: top + p.y };
      }
    }
    const packed = { at, width, height: Math.max(...tops) };
    if (!best || spread(packed) < spread(best)) best = packed;
  }
}

/**
 * Linked tables left to right, each before the table it points to. Columns too tall for the
 * screen are split into several.
 */
function layered(cards: Card[], links: Link[]): Block {
  const degree = new Map<string, number>();
  for (const end of links.flatMap((l) => [l.source, l.target])) {
    degree.set(end, (degree.get(end) ?? 0) + 1);
  }
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: CARD_GAP, ranksep: LINK_GAP });
  g.setDefaultEdgeLabel(() => ({}));
  for (const c of cards) g.setNode(c.id, { width: c.width, height: tableHeight(c.columns) });
  for (const l of links) {
    const siblings = links.filter((o) => o.target === l.target && degree.get(o.source) === 1);
    const flip = siblings.length >= HUB && siblings.indexOf(l) % 2 === 1;
    if (flip) g.setEdge(l.target, l.source);
    else g.setEdge(l.source, l.target);
  }
  dagre.layout(g);

  const boxes = cards.map(({ id }) => ({ id, ...g.node(id) }));
  const { width = 0, height = 0 } = g.graph();
  let best: Block = {
    at: Object.fromEntries(
      boxes.map((n) => [
        n.id,
        { x: Math.round(n.x - n.width / 2), y: Math.round(n.y - n.height / 2) },
      ]),
    ),
    width,
    height,
  };
  const ranks = [...new Set(boxes.map((n) => n.x))]
    .sort((a, b) => a - b)
    .map((x) => boxes.filter((n) => n.x === x).sort((a, b) => a.y - b.y));
  for (let parts = 2; parts <= cards.length; parts++) {
    const limit = height / parts;
    const at: Record<string, Point> = {};
    let x = -LINK_GAP;
    let tallest = 0;
    for (const rank of ranks) {
      x += LINK_GAP - CARD_GAP;
      const columns: (typeof rank)[] = [[]];
      let filled = 0;
      for (const n of rank) {
        if (filled > 0 && filled + n.height > limit) {
          columns.push([]);
          filled = 0;
        }
        columns.at(-1)!.push(n);
        filled += n.height + CARD_GAP;
      }
      for (const column of columns) {
        x += CARD_GAP;
        let y = -(column.reduce((sum, n) => sum + n.height + CARD_GAP, -CARD_GAP) / 2);
        tallest = Math.max(tallest, -y * 2);
        for (const n of column) {
          at[n.id] = { x, y };
          y += n.height + CARD_GAP;
        }
        x += Math.max(...column.map((n) => n.width));
      }
    }
    if (x / SCREEN > spread(best)) break;
    if (Math.max(x / SCREEN, tallest) < spread(best)) {
      for (const p of Object.values(at)) p.y = Math.round(p.y + tallest / 2);
      best = { at, width: x, height: tallest };
    }
  }
  return best;
}

/**
 * Positions (top-left corners) for every table: each group of linked tables is laid out on its
 * own, then the groups and the tables without links are packed to fill a screen.
 */
export function autoLayout(tables: Card[], edges: Link[]): Record<string, Point> {
  // Every table starts as its own group; a link merges the groups of its two ends.
  const groupOf = new Map(tables.map((t) => [t.id, [t]]));
  // One link per pair of tables, and only between tables being placed.
  const pairs = new Map(
    edges
      .filter((e) => e.source !== e.target && groupOf.has(e.source) && groupOf.has(e.target))
      .map((e) => [`${e.source}\n${e.target}`, e]),
  );
  const links = [...pairs.values()];
  for (const { source, target } of links) {
    const [from, to] = [groupOf.get(source)!, groupOf.get(target)!];
    if (from === to) continue;
    to.push(...from);
    for (const t of from) groupOf.set(t.id, to);
  }
  const groups = [...new Set(groupOf.values())];
  const linked = groups
    .filter((g) => g.length > 1)
    .map((g) => {
      const block = layered(
        g,
        links.filter((l) => groupOf.get(l.source) === g),
      );
      return { ...block, width: block.width + GROUP_GAP, height: block.height + GROUP_GAP };
    })
    .sort((a, b) => b.width * b.height - a.width * a.height);
  const single = groups
    .filter((g) => g.length === 1)
    .map(([t]) => ({
      at: { [t.id]: { x: 0, y: 0 } },
      width: t.width + CARD_GAP,
      height: tableHeight(t.columns) + CARD_GAP,
    }));
  return Object.fromEntries(
    Object.entries(pack([...linked, ...single])).map(([id, p]) => [
      id,
      { x: p.x + 24, y: p.y + 24 },
    ]),
  );
}

const words = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** "order_items" and "OrderItem" → "order_item". */
const singular = (parts: string[]) =>
  parts
    .join("_")
    .replace(/ies$/, "y")
    .replace(/(ss|sh|ch|x)es$/, "$1")
    .replace(/([^su])s$/, "$1");

/**
 * Links that names suggest where the schema has no foreign key: a column "customer_id" to
 * "customers" and, for a table with no other link, "job_postings" to "job". Only for arranging.
 */
export function guessLinks(
  tables: { id: string; name: string; columns: { name: string }[] }[],
  edges: Link[],
): Link[] {
  const byName = new Map(tables.map((t) => [singular(words(t.name)), t.id]));
  const linked = new Set(edges.flatMap((e) => [e.source, e.target]));
  const guesses: Link[] = [];
  const guess = (source: string, target: string | undefined) => {
    if (!target || target === source) return false;
    guesses.push({ source, target });
    linked.add(source).add(target);
    return true;
  };
  for (const t of tables) {
    for (const column of t.columns) {
      const parts = words(column.name);
      if (parts.length < 2 || parts.pop() !== "id") continue;
      // "billing_address_id" also matches "addresses".
      while (parts.length > 0 && !guess(t.id, byName.get(singular(parts)))) parts.shift();
    }
  }
  for (const t of tables) {
    const parts = words(t.name);
    while (!linked.has(t.id) && parts.length > 1) {
      parts.pop();
      guess(t.id, byName.get(singular(parts)));
    }
  }
  return guesses;
}

/** Handle id for a column (or the table header) on one side of a card. */
export const handleId = (side: Side, column: string) => `${side}:${column}`;

/** Column name from a handle id ("R:customer_id" → "customer_id"). */
export const handleColumn = (id: string) => id.slice(2);

/**
 * Which sides a relationship line should leave and enter, from where the two
 * cards are. Side by side: the facing sides. Stacked (cards overlap
 * horizontally) or a self-reference: both on the right, so the line brackets
 * around instead of cutting through a card. `widths` are the two cards' widths.
 */
export function edgeSides(
  source: Point,
  target: Point,
  sameTable = false,
  widths = { source: TABLE_WIDTH, target: TABLE_WIDTH },
): { source: Side; target: Side } {
  const dx = target.x - source.x;
  // Stacked when the card on the left reaches most of the way to the other one.
  const leftWidth = dx > 0 ? widths.source : widths.target;
  if (sameTable || Math.abs(dx) < leftWidth * 0.75) return { source: "R", target: "R" };
  return dx > 0 ? { source: "R", target: "L" } : { source: "L", target: "R" };
}

/** Places a new table to the right of everything already on the canvas. */
export function nextFreePosition(
  positions: Record<string, Point>,
  widths: Record<string, number> = {},
): Point {
  const entries = Object.entries(positions);
  if (entries.length === 0) return { x: 24, y: 24 };
  return {
    x: Math.max(...entries.map(([id, p]) => p.x + (widths[id] ?? TABLE_WIDTH))) + 80,
    y: Math.min(...entries.map(([, p]) => p.y)),
  };
}
