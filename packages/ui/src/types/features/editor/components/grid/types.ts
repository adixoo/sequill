import type { CellValue, ColumnKeys } from "@sequill/ui/types/lib/sqlite/types.ts";

export interface GridColumn extends ColumnKeys {
  name: string;
  /** Declared type ("" when none). */
  type: string;
  /** False for generated columns and read-only results. */
  editable: boolean;
}

export interface CellEdit {
  row: number;
  column: string;
  value: CellValue;
}
