import { useId } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { GripVertical, Plus, Trash } from "@sequill/ui/components/atoms/icons.tsx";
import { Input } from "@sequill/ui/components/atoms/input.tsx";
import { useSortableRows } from "@sequill/ui/hooks/use-sortable-rows.ts";
import { cn, newId } from "@sequill/ui/utils/index.ts";
import { moveItem } from "@sequill/ui/utils/data/grid.ts";
import { duplicateValues } from "@sequill/ui/features/vis/lib/model.ts";
import type { EnumValueRow } from "@sequill/ui/types/features/vis/components/enum-values-editor.ts";

export const toRows = (values: string[]): EnumValueRow[] =>
  values.map((value) => ({ id: newId(), value }));

/**
 * An enum's values as a list: drag a row by its handle (or focus the handle and press the
 * arrow keys) to reorder, remove a row, or add one at the end.
 */
export function EnumValuesEditor({
  rows,
  onChange,
}: {
  rows: EnumValueRow[];
  onChange(rows: EnumValueRow[]): void;
}) {
  const base = useId();
  const { handleProps, offsetOf, dragged } = useSortableRows(rows.length, (from, to) =>
    onChange(moveItem(rows, from, to)),
  );
  const dupes = duplicateValues(rows.map((r) => r.value.trim()));

  // The new row is there once the list re-renders.
  const focusLater = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm leading-none font-medium">Values</legend>
      <ol className="-my-1 flex flex-col">
        {rows.map((row, i) => {
          const label = row.value.trim() || `value ${i + 1}`;
          const duplicate = dupes.has(row.value.trim());
          const offset = offsetOf(i);
          return (
            <li
              key={row.id}
              // Padding, not a gap: the drag measures rows by their own height.
              style={offset ? { transform: `translateY(${offset}px)` } : undefined}
              className={cn(
                "relative flex items-center gap-2 py-1",
                dragged !== null &&
                  (dragged === i
                    ? "z-10"
                    : "transition-transform duration-150 motion-reduce:transition-none"),
              )}
            >
              <Button
                {...handleProps(i)}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${label}`}
                title="Drag, or press the arrow keys, to reorder"
                className="cursor-grab touch-none text-ink-muted"
              >
                <GripVertical />
              </Button>
              <Input
                id={`${base}-value-${row.id}`}
                aria-label={`Value ${i + 1}`}
                aria-invalid={duplicate || undefined}
                value={row.value}
                onChange={(e) =>
                  onChange(rows.map((r) => (r.id === row.id ? { ...r, value: e.target.value } : r)))
                }
                spellCheck={false}
              />
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Remove ${label}`}
                onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
              >
                <Trash />
              </Button>
            </li>
          );
        })}
      </ol>
      {dupes.size > 0 && (
        <p role="alert" className="text-sm text-rose-ink">
          Each value can appear only once: {[...dupes].join(", ")}.
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => {
          const row = toRows([""])[0];
          onChange([...rows, row]);
          focusLater(`${base}-value-${row.id}`);
        }}
      >
        <Plus /> Add value
      </Button>
    </fieldset>
  );
}
