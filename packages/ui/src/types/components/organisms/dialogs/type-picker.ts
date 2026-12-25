import type { DataType } from "@sequill/ui/types/constants/data-types.ts";

/** The types a column can take: a database's own types, and the enums its schema defines. */
export interface TypeChoices {
  /** The database's name, for the group heading ("PostgreSQL"). */
  label: string;
  types: readonly DataType[];
  enums: readonly string[];
}
