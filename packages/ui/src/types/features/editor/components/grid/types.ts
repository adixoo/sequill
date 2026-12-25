import type { CellValue, ForeignKey } from "@sequill/ui/types/lib/sqlite/types.ts";

export interface GridColumn {
  name: string;
  /** Declared type ("" when none). */
  type: string;
  pk?: boolean;
  fk?: ForeignKey | null;
  /** False for generated columns and read-only results. */
  editable: boolean;
}

export interface CellEdit {
  row: number;
  column: string;
  value: CellValue;
}
