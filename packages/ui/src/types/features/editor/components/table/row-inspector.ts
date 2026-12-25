import type { Row } from "@sequill/ui/types/lib/sqlite/types.ts";

/** `id` changes for every opening, so the form starts fresh each time. */
export type InspectorTarget =
  | { kind: "edit"; id: number; row: Row; index: number }
  | { kind: "new"; id: number; initial?: Row };
