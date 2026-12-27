import { ArrowDown, ArrowUp, Plus, Trash } from "@sequill/ui/components/atoms/icons.tsx";
import { useState, type ReactNode } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { Checkbox } from "@sequill/ui/components/atoms/checkbox.tsx";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@sequill/ui/components/atoms/dialog.tsx";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@sequill/ui/components/atoms/responsive-dialog.tsx";
import { Input } from "@sequill/ui/components/atoms/input.tsx";
import { Label } from "@sequill/ui/components/atoms/label.tsx";
import { useRunStatements, useSchema } from "@sequill/ui/hooks/use-db.ts";
import {
  buildAddColumn,
  buildCreateIndex,
  buildCreateTable,
  emptyColumn,
} from "@sequill/ui/lib/sqlite/ddl.ts";
import type { ColumnDef } from "@sequill/ui/types/lib/sqlite/ddl.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import { moveItem } from "@sequill/ui/utils/data/grid.ts";
import { cn } from "@sequill/ui/utils/index.ts";
import { Check, ColumnFields } from "./column-fields";
import { SqlPreview } from "./simple-dialogs";

function useTableList() {
  const dbId = useWorkspace((s) => s.dbId);
  const schema = useSchema(dbId);
  return (schema.data?.tables ?? [])
    .filter((t) => t.kind === "table" && t.name !== "sqlite_sequence")
    .map((t) => ({ name: t.name, columns: t.columns.map((c) => c.name) }));
}

function tryBuild(build: () => string): { sql: string | null; problem: string | null } {
  try {
    return { sql: build(), problem: null };
  } catch (error) {
    return { sql: null, problem: error instanceof Error ? error.message : String(error) };
  }
}

function SchemaDialogFrame({
  title,
  description,
  build,
  success,
  submitLabel,
  onDone,
  onClose,
  children,
  wide,
}: {
  title: string;
  description: string;
  /** The SQL for what the fields say; throws what is still missing. */
  build(): string;
  /** The toast once it ran. */
  success: string;
  submitLabel: string;
  onDone?(): void;
  onClose(): void;
  children: ReactNode;
  wide?: boolean;
}) {
  const run = useRunStatements();
  const { sql, problem } = tryBuild(build);
  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
      {/* Header and footer stay put; only the fields between them scroll. */}
      <ResponsiveDialogContent
        className={cn(
          "flex max-h-[90dvh] flex-col gap-0 p-0",
          wide ? "sm:max-w-3xl" : "sm:max-w-xl",
        )}
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (!sql) return;
            run.mutate(
              { statements: [{ sql, params: [] }], schema: true, success },
              {
                onSuccess: () => {
                  onClose();
                  onDone?.();
                },
              },
            );
          }}
        >
          <DialogHeader className="border-b-2 border-hairline p-4 pr-12">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            {children}
            {sql && <SqlPreview sql={sql} />}
          </div>
          <DialogFooter className="m-0 sm:items-center">
            {/* Until the form is complete there's no SQL to preview; say what's missing instead.
                In a phone drawer it takes its own line above the buttons. */}
            {!sql && problem && (
              <p
                role="status"
                className="basis-full text-xs text-ink-muted sm:mr-auto sm:basis-auto"
              >
                {problem}
              </p>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!sql || run.isPending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function CreateTableDialog({ onClose }: { onClose(): void }) {
  const tables = useTableList();
  const openTable = useWorkspace((s) => s.openTable);
  const [name, setName] = useState("");
  const [withoutRowid, setWithoutRowid] = useState(false);
  const [strict, setStrict] = useState(false);
  const [columns, setColumns] = useState<ColumnDef[]>([
    { ...emptyColumn("id"), type: "INTEGER", primaryKey: true },
    emptyColumn(""),
  ]);

  const iconButton = (
    label: string,
    Icon: typeof Trash,
    disabled: boolean,
    change: (cols: ColumnDef[]) => ColumnDef[],
  ) => (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      disabled={disabled}
      onClick={() => setColumns(change)}
    >
      <Icon />
    </Button>
  );

  return (
    <SchemaDialogFrame
      wide
      title="New table"
      description="Define the columns. You can add more later."
      build={() => buildCreateTable({ name, columns, withoutRowid, strict })}
      success={`Created ${name.trim()}`}
      submitLabel="Create table"
      onClose={onClose}
      onDone={() => openTable(name.trim())}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="table-name">Table name</Label>
        <Input
          id="table-name"
          autoFocus
          placeholder="customers"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="font-mono"
        />
      </div>
      <section className="flex flex-col gap-2" aria-labelledby="table-columns">
        <h3 id="table-columns" className="q-label text-ink-muted">
          Columns <span className="q-num">· {columns.length}</span>
        </h3>
        {columns.map((col, i) => (
          <ColumnFields
            key={i}
            col={col}
            mode="create"
            tables={tables}
            onChange={(c) => setColumns((cols) => cols.map((x, j) => (j === i ? c : x)))}
            actions={
              <span className="flex">
                {iconButton("Move up", ArrowUp, i === 0, (cols) => moveItem(cols, i, i - 1))}
                {iconButton("Move down", ArrowDown, i === columns.length - 1, (cols) =>
                  moveItem(cols, i, i + 1),
                )}
                {iconButton("Remove column", Trash, columns.length === 1, (cols) =>
                  cols.filter((_, j) => j !== i),
                )}
              </span>
            }
          />
        ))}
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => setColumns((c) => [...c, emptyColumn("")])}
        >
          <Plus /> Add column
        </Button>
      </section>
      <section className="flex flex-col gap-2" aria-labelledby="table-options">
        <h3 id="table-options" className="q-label text-ink-muted">
          Table options
        </h3>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Check label="WITHOUT ROWID" checked={withoutRowid} onChange={setWithoutRowid} />
          <Check label="STRICT typing" checked={strict} onChange={setStrict} />
        </div>
      </section>
    </SchemaDialogFrame>
  );
}

export function AddColumnDialog({ table, onClose }: { table: string; onClose(): void }) {
  const tables = useTableList();
  const [col, setCol] = useState<ColumnDef>(emptyColumn(""));
  return (
    <SchemaDialogFrame
      title={`Add a column to ${table}`}
      description="Existing rows get the default value (or NULL)."
      build={() => buildAddColumn(table, col)}
      success={`Added ${col.name.trim()}`}
      submitLabel="Add column"
      onClose={onClose}
    >
      <ColumnFields layout="form" col={col} onChange={setCol} tables={tables} mode="add" />
    </SchemaDialogFrame>
  );
}

export function CreateIndexDialog({ table, onClose }: { table: string; onClose(): void }) {
  const tables = useTableList();
  const columns = tables.find((t) => t.name === table)?.columns ?? [];
  const [picked, setPicked] = useState<{ name: string; desc: boolean }[]>([]);
  const [unique, setUnique] = useState(false);
  const [where, setWhere] = useState("");
  const defaultName = `${table}_${picked.map((p) => p.name).join("_") || "idx"}`.replace(
    /\W+/g,
    "_",
  );
  const [name, setName] = useState<string | null>(null);
  const indexName = name ?? defaultName;

  return (
    <SchemaDialogFrame
      title={`Create an index on ${table}`}
      description="Pick columns in the order queries filter or sort by them."
      build={() => buildCreateIndex({ name: indexName, table, columns: picked, unique, where })}
      success={`Created ${indexName}`}
      submitLabel="Create index"
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="index-name">Index name</Label>
        <Input
          id="index-name"
          value={indexName}
          onChange={(e) => setName(e.target.value)}
          className="font-mono"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="q-label mb-2 text-ink-muted">Columns</legend>
        <ul className="flex flex-col gap-1">
          {columns.map((c) => {
            const p = picked.find((x) => x.name === c);
            const position = picked.findIndex((x) => x.name === c);
            return (
              <li key={c} className="flex items-center gap-3 rounded-xs px-2 py-1 hover:bg-active">
                <label className="flex flex-1 items-center gap-2 text-sm">
                  <Checkbox
                    checked={!!p}
                    onCheckedChange={(v) =>
                      setPicked((s) =>
                        v ? [...s, { name: c, desc: false }] : s.filter((x) => x.name !== c),
                      )
                    }
                  />
                  <span className="font-mono">{c}</span>
                  {position >= 0 && (
                    <span className="q-num font-mono text-[0.6875rem] text-ink-muted">
                      #{position + 1}
                    </span>
                  )}
                </label>
                {p && (
                  <Check
                    label="Descending"
                    checked={p.desc}
                    onChange={(desc) =>
                      setPicked((s) => s.map((x) => (x.name === c ? { ...x, desc } : x)))
                    }
                  />
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <Check label="Unique" checked={unique} onChange={setUnique} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="index-where">Only rows where (optional)</Label>
        <Input
          id="index-where"
          placeholder="deleted_at IS NULL"
          value={where}
          onChange={(e) => setWhere(e.target.value)}
          className="font-mono"
        />
      </div>
    </SchemaDialogFrame>
  );
}
