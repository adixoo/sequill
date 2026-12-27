import { Minus } from "@sequill/ui/components/atoms/icons.tsx";
import { SchemaIcon } from "@sequill/ui/components/molecules/schema-icon.tsx";
import type { DiagramTable, DiagramColumn } from "@sequill/ui/types/features/vis/lib/model.ts";
import { columnMarks } from "@sequill/ui/utils/data/column-marks.ts";
import { cn } from "@sequill/ui/utils/index.ts";

/*
 * Unsaved schema changes: added is green, edited is blue, deleted is rose and
 * struck through. Color is the only visual cue besides the strike; screen readers get text.
 */

/** The icon before a column name: deleted, or its most important key or index. */
export function ColumnIcon({ column }: { column: DiagramColumn }) {
  if (column.change === "dropped") {
    return <Minus className="size-3 text-rose-ink" aria-label="Deleted when you save" />;
  }
  const [first] = columnMarks(column);
  return first ? <SchemaIcon {...first} className="size-3" /> : null;
}

/** A column's other keys and indexes, after its name so the names stay lined up. */
export function MoreColumnIcons({ column }: { column: DiagramColumn }) {
  return columnMarks(column)
    .slice(1)
    .map((m) => <SchemaIcon key={m.mark} {...m} className="size-3" />);
}

/** A column's name in the color of its pending change. */
export function ColumnName({ column, className }: { column: DiagramColumn; className?: string }) {
  return (
    <>
      <span
        className={cn(
          "truncate",
          column.change === "dropped"
            ? "text-rose-ink line-through"
            : column.change === "edited"
              ? "text-edited-ink"
              : column.draft
                ? "text-added-ink"
                : column.pk || column.fk
                  ? "text-ink"
                  : "text-ink-soft",
          !column.name && "italic",
          className,
        )}
        title={
          column.originalName && column.originalName !== column.name
            ? `Was ${column.originalName}`
            : undefined
        }
      >
        {column.name || "unnamed"}
      </span>
      {column.change === "edited" ? (
        <span className="sr-only">, changed</span>
      ) : (
        column.draft && <span className="sr-only">, new column</span>
      )}
    </>
  );
}

/** Text color for a table name with a pending change, or null when unchanged. */
export function tableChangeClass(table: DiagramTable): string | null {
  if (table.change === "dropped") return "text-rose-ink line-through";
  if (table.change === "renamed") return "text-edited-ink";
  if (table.kind === "draft") return "text-added-ink";
  return null;
}

/** Screen-reader text for a table's pending change. */
export function tableChangeLabel(table: DiagramTable): string | null {
  if (table.change === "dropped") return "deleted when you save";
  if (table.change === "renamed") return `renamed from ${table.originalName}`;
  if (table.kind === "draft") return "new table";
  return null;
}
