import type { ColumnDef, TableDef } from "@sequill/ui/types/lib/sqlite/ddl.ts";
import type { ColumnKeys, ExtraObject } from "@sequill/ui/types/lib/sqlite/types.ts";

export interface DraftTable extends TableDef {
  id: string;
}

/** A pending change to an existing column. `def.name` is the column's new name. */
export type ColumnChange = { kind: "drop" } | { kind: "change"; def: ColumnDef };

/**
 * What the user has designed but not saved yet. Existing tables and columns are
 * always keyed by their current names in the database.
 */
export interface Draft {
  tables: DraftTable[];
  /** New columns for existing tables. */
  addedColumns: Record<string, ColumnDef[]>;
  /** Existing table → new name. */
  renamedTables: Record<string, string>;
  droppedTables: string[];
  /** Existing table → existing column → change. */
  columnChanges: Record<string, Record<string, ColumnChange>>;
  /**
   * Existing table → its column keys (`DiagramColumn.key`: "o:<name>", "a:<index>") in their
   * new order. Tables without an entry keep their order, new columns last.
   */
  columnOrder?: Record<string, string[]>;
  /**
   * An imported schema's enums, functions, procedures, triggers, views, sequences and
   * types: `objectKey` as stored → its new definition, or null to delete it.
   */
  objects: Record<string, ExtraObject | null>;
  /**
   * Table colors an assistant set over MCP: table name as shown → color, or null to clear.
   * The designer moves them into its own colors and takes them out of the draft.
   */
  colors?: Record<string, string | null>;
}

export type DiagramTableKind = "table" | "view" | "virtual" | "draft";

export interface DiagramColumn extends ColumnKeys {
  /** Name as it will be after saving. */
  name: string;
  type: string;
  pk: boolean;
  notNull: boolean;
  /** Referenced table and column, when this column is a foreign key. */
  fk: { table: string; column: string | null; with?: string[] } | null;
  /** Not in the database yet. */
  draft: boolean;
  /** Pending change to an existing column. */
  change?: "edited" | "dropped";
  /**
   * Stable id within its table for editing: "o:<name>" for a column in the
   * database, "a:<index>" for a column added to an existing table, "n:<index>"
   * for a column of a new table.
   */
  key: string;
  /** The column's name in the database, when it exists there. */
  originalName?: string;
}

export interface DiagramTable {
  id: string;
  /** Name as it will be after saving. */
  name: string;
  kind: DiagramTableKind;
  columns: DiagramColumn[];
  /** Set for tables designed in the draft. */
  draftId?: string;
  /** The table's name in the database, for existing tables. */
  originalName?: string;
  change?: "renamed" | "dropped";
}

export interface DiagramEdge {
  id: string;
  source: string;
  sourceColumn: string;
  target: string;
  targetColumn: string;
  draft: boolean;
}

export interface Diagram {
  tables: DiagramTable[];
  edges: DiagramEdge[];
}

export type ColumnEditMode = "create" | "add";

/** One imported object as the outline shows it: its key in the draft and what the draft does to it. */
export interface ObjectEntry {
  key: string;
  object: ExtraObject;
  state: "same" | "changed" | "new" | "deleted";
}
