import type { TableColor } from "@sequill/ui/types/features/vis/lib/colors.ts";
import type { DiagramTable } from "@sequill/ui/types/features/vis/lib/model.ts";
import type { SchemaEditor } from "@sequill/ui/types/features/vis/components/column-editor.ts";
import type { Node } from "@xyflow/react";

export type TableNodeData = {
  table: DiagramTable;
  dimmed: boolean;
  color: TableColor | null;
  editor: SchemaEditor;
  /** Showing the schema as saved: nothing can be edited. */
  readOnly?: boolean;
};

export type TableNodeType = Node<TableNodeData, "table">;
