import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  Eye,
  Fingerprint,
  HelpCircle,
  KeyRing,
  KeyRound,
  Link,
  ListTree,
  Zap,
} from "@sequill/ui/components/atoms/icons.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@sequill/ui/components/atoms/popover.tsx";
import { Hint } from "@sequill/ui/components/atoms/tooltip.tsx";
import type { ColumnKeys, SchemaMark } from "@sequill/ui/types/lib/sqlite/types.ts";
import { columnMarks } from "@sequill/ui/utils/data/column-marks.ts";
import { cn } from "@sequill/ui/utils/index.ts";

/** One icon and color per part of a schema, the same everywhere in the app, and what it means. */
const ICONS = {
  pk: [KeyRound, "text-butter-ink", "Primary key", "Tells each row apart"],
  compositePk: [
    KeyRing,
    "text-butter-ink",
    "Composite primary key",
    "Several columns that together tell each row apart",
  ],
  fk: [Link, "text-sky-ink", "Foreign key", "Points to a row in another table"],
  unique: [Fingerprint, "text-lilac-ink", "Unique", "No two rows can have the same value"],
  index: [ListTree, "text-ink-muted", "Index", "Makes finding and sorting rows faster"],
  trigger: [Zap, "text-peach-ink", "Trigger", "SQL that runs by itself when rows change"],
  view: [Eye, "text-lilac-ink", "View", "A saved query that reads like a table"],
} as const;

/** The icon of a key, index or trigger; `label` is its tooltip and its name for screen readers. */
export function SchemaIcon({
  mark,
  label,
  className,
}: {
  mark: SchemaMark;
  label?: string;
  className?: string;
}) {
  const [Icon, color] = ICONS[mark];
  return (
    <span title={label} className={cn("shrink-0", color)}>
      <Icon className={cn("size-3.5", className)} aria-label={label} />
    </span>
  );
}

/** The icons of every key and index a column belongs to. */
export function ColumnMarks({ keys, className }: { keys: ColumnKeys; className?: string }) {
  return columnMarks(keys).map((m) => <SchemaIcon key={m.mark} {...m} className={className} />);
}

/** A button that lists every schema icon and what it means. */
export function IconLegend() {
  return (
    <Popover>
      <Hint label="What the icons mean">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="What the icons mean">
            <HelpCircle />
          </Button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="start" aria-label="What the icons mean" className="w-80 p-3">
        <ul className="flex flex-col gap-2.5">
          {Object.values(ICONS).map(([Icon, color, name, meaning]) => (
            <li key={name} className="flex gap-2.5">
              <Icon className={cn("mt-0.5 size-4 shrink-0", color)} />
              <span>
                <span className="font-medium text-ink">{name}</span>
                <span className="block text-xs text-ink-muted">{meaning}</span>
              </span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
