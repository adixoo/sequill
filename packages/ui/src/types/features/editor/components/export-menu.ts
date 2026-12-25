import type { Row } from "@sequill/ui/types/lib/sqlite/types.ts";

export interface ExportSource {
  label: string;
  load(): Promise<{ columns: string[]; rows: Row[] }>;
}
