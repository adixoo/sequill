import { Braces, CornerDownRight, Download, Trash } from "@sequill/ui/components/atoms/icons.tsx";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { ColumnMarks } from "@sequill/ui/components/molecules/schema-icon.tsx";
import { columnKeys } from "@sequill/ui/utils/data/column-marks.ts";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { Label } from "@sequill/ui/components/atoms/label.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@sequill/ui/components/atoms/sheet.tsx";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@sequill/ui/components/atoms/input-group.tsx";
import { safeFileName } from "@sequill/ui/utils/data/export.ts";
import { saveFile } from "@sequill/ui/lib/save-file.ts";
import {
  blobImageType,
  formatBytes,
  looksLikeJson,
  textToValue,
  valueToText,
} from "@sequill/ui/utils/data/format.ts";
import {
  defaultValueText,
  isWritableColumn,
  visibleColumns,
} from "@sequill/ui/lib/sqlite/introspect.ts";
import type { CellValue, RelationInfo, ColumnInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { cn } from "@sequill/ui/utils/index.ts";
import type { InspectorTarget } from "@sequill/ui/types/features/editor/components/table/row-inspector.ts";

/** What each field was set to (a string is text as typed); a missing one keeps its value or default. */
type Fields = Record<string, string | Uint8Array | null | undefined>;

interface RowInspectorProps {
  relation: RelationInfo;
  target: InspectorTarget | null;
  onClose(): void;
  onSave(values: { column: string; value: CellValue }[]): Promise<boolean>;
  onDelete?(): void;
  onFollowForeignKey?(column: string, value: CellValue): void;
}

function BlobPreview({ bytes }: { bytes: Uint8Array }) {
  const type = blobImageType(bytes);
  const url = useMemo(
    () => (type ? URL.createObjectURL(new Blob([bytes as BlobPart], { type })) : null),
    [bytes, type],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  if (!url) {
    const hex = Array.from(bytes.subarray(0, 48), (b) => b.toString(16).padStart(2, "0")).join(" ");
    return (
      <code className="block font-mono text-[0.6875rem] break-all text-ink-muted">
        {hex}
        {bytes.length > 48 ? " …" : ""}
      </code>
    );
  }
  return (
    <img
      src={url}
      alt="BLOB image preview"
      className="max-h-40 rounded-xs bg-raised object-contain"
    />
  );
}

/** Past this many characters a value reads better in a textarea than a one-line input. */
const LONG_TEXT = 60;

const needsTextarea = (text: string) =>
  text.length > LONG_TEXT || text.includes("\n") || looksLikeJson(text);

/** A new row's fields filled from the columns' defaults, where the form can show the value. */
function defaultFields(columns: ColumnInfo[]): Record<string, string> {
  const now = new Date();
  return Object.fromEntries(
    columns.flatMap((c) => {
      const text = isWritableColumn(c) ? defaultValueText(c.defaultValue, now) : null;
      return text === null ? [] : [[c.name, text]];
    }),
  );
}

function initialFields(
  relation: RelationInfo,
  columns: ColumnInfo[],
  target: InspectorTarget,
  defaults: Record<string, string>,
): Fields {
  if (target.kind !== "new") return {};
  const { initial } = target;
  if (!initial) return defaults;
  return Object.fromEntries(
    columns.flatMap((c, i) => {
      // Let SQLite assign a new rowid alias / autoincrement key when duplicating.
      if (!isWritableColumn(c) || (c.pk > 0 && relation.rowidName && c.type === "INTEGER"))
        return [];
      const v = initial[i];
      return [[c.name, v === null || v instanceof Uint8Array ? v : valueToText(v)]];
    }),
  );
}

export function RowInspector({ target, onClose, ...props }: RowInspectorProps) {
  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 bg-surface p-0 sm:max-w-lg">
        {target && <InspectorForm key={target.id} target={target} onClose={onClose} {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function InspectorForm({
  relation,
  target,
  onClose,
  onSave,
  onDelete,
  onFollowForeignKey,
}: RowInspectorProps & { target: InspectorTarget }) {
  const columns = visibleColumns(relation);
  // Fixed for this opening, so a filled-in default doesn't count as the user's change.
  const [defaults] = useState(() => (target.kind === "new" ? defaultFields(columns) : {}));
  const [fields, setFields] = useState<Fields>(() =>
    initialFields(relation, columns, target, defaults),
  );
  // Long, multi-line or JSON values get a textarea; picked once so a field never swaps while typed in.
  const [multiline] = useState(() => {
    const start = target.kind === "edit" ? target.row : target.initial;
    return new Set(
      columns
        .filter((_, i) => {
          const v = start?.[i];
          return typeof v === "string" && needsTextarea(v);
        })
        .map((c) => c.name),
    );
  });
  const [saving, setSaving] = useState(false);

  const current = (i: number): CellValue =>
    target.kind === "edit" ? (target.row[i] ?? null) : null;

  const changed = columns.flatMap((c) => {
    const f = fields[c.name];
    if (f === undefined) return [];
    return [{ column: c.name, value: typeof f === "string" ? textToValue(f, c.type) : f }];
  });
  const isDefault = (column: string) =>
    fields[column] !== undefined && fields[column] === defaults[column];
  const edited = changed.filter((c) => !isDefault(c.column)).length;

  const save = async () => {
    setSaving(true);
    const ok = await onSave(changed);
    setSaving(false);
    if (ok) onClose();
  };

  const isNew = target.kind === "new";
  return (
    <>
      <SheetHeader className="border-b-2 border-hairline">
        <SheetTitle>
          {target.kind === "new" ? `New row in ${relation.name}` : `Row ${target.index + 1}`}
        </SheetTitle>
        <SheetDescription>
          {isNew
            ? "Leave a field on its default to let SQLite fill it in."
            : relation.editable
              ? "Changes are saved together when you press Save."
              : "This relation is read-only."}
        </SheetDescription>
      </SheetHeader>
      <form
        id="row-inspector"
        className="flex-1 overflow-y-auto p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <ul className="flex flex-col gap-4">
          {columns.map((c, i) => {
            const original = current(i);
            const f = fields[c.name];
            const writable = relation.editable && isWritableColumn(c);
            const fk = relation.foreignKeys.find((k) => k.from === c.name);
            const shown: CellValue = f === undefined ? original : f;
            const isNull = shown === null && !(isNew && f === undefined);
            const isBlob = shown instanceof Uint8Array;
            const text = valueToText(shown);
            const long = multiline.has(c.name);
            const id = `field-${i}`;
            return (
              <li
                key={c.name}
                className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[7.5rem_minmax(0,1fr)]"
              >
                {/* Label on the left, aligned with the first line of the field. */}
                <div className="flex min-w-0 flex-col gap-1 sm:pt-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <ColumnMarks keys={columnKeys(relation, c.name)} />
                    <Label htmlFor={id} className="min-w-0 font-semibold break-all text-ink">
                      {c.name}
                    </Label>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono text-[0.6875rem] text-ink-muted lowercase">
                      {c.type || "any"}
                    </span>
                    {c.notNull && <span className="q-table-head">not null</span>}
                    {c.hidden >= 2 && <span className="q-table-head">generated</span>}
                  </div>
                  {fk && shown !== null && onFollowForeignKey && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      className="h-auto self-start p-0 text-sky-ink"
                      onClick={() => onFollowForeignKey(c.name, shown)}
                    >
                      <CornerDownRight /> {fk.table}
                    </Button>
                  )}
                </div>
                <div className="flex min-w-0 flex-col">
                  {(() => {
                    const set = (next: Fields[string]) =>
                      setFields((s) => ({ ...s, [c.name]: next }));
                    const placeholder =
                      isNew && f === undefined
                        ? c.defaultValue !== null
                          ? `Default: ${c.defaultValue}`
                          : c.pk > 0
                            ? "Assigned automatically"
                            : c.notNull
                              ? "Required"
                              : "NULL"
                        : isNull
                          ? "NULL"
                          : "";
                    // Small actions sit inside the field, so the form stays one control per row.
                    const actions = writable && (
                      <>
                        {isNew && f !== undefined && !isDefault(c.name) && (
                          <InputGroupButton onClick={() => set(undefined)}>
                            Use default
                          </InputGroupButton>
                        )}
                        {!isBlob && looksLikeJson(text) && (
                          <InputGroupButton
                            onClick={() => set(JSON.stringify(JSON.parse(text), null, 2))}
                          >
                            <Braces /> Format JSON
                          </InputGroupButton>
                        )}
                        {!c.notNull && !isNull && (
                          <InputGroupButton
                            aria-label={`Set ${c.name} to NULL`}
                            className="font-mono"
                            onClick={() => set(null)}
                          >
                            NULL
                          </InputGroupButton>
                        )}
                      </>
                    );
                    const control = {
                      id,
                      value: text,
                      readOnly: !writable,
                      placeholder,
                      onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                        set(e.target.value),
                      className: cn(
                        "font-mono text-[0.8125rem] max-md:text-base",
                        isNull && "placeholder:italic",
                      ),
                    };
                    if (isBlob)
                      return (
                        <div className="flex flex-col gap-2 rounded-lg border border-input bg-raised p-3">
                          <BlobPreview bytes={shown as Uint8Array} />
                          <div className="flex items-center gap-1">
                            <p className="mr-auto font-mono text-xs text-ink-muted">
                              {formatBytes((shown as Uint8Array).byteLength)}
                            </p>
                            <InputGroupButton
                              onClick={() =>
                                void saveFile(
                                  `${safeFileName(`${relation.name}-${c.name}`)}.bin`,
                                  () => shown as BlobPart,
                                )
                              }
                            >
                              <Download /> Download
                            </InputGroupButton>
                            {actions}
                          </div>
                        </div>
                      );
                    return (
                      <InputGroup>
                        {long ? (
                          <InputGroupTextarea
                            {...control}
                            rows={Math.min(10, Math.max(3, text.split("\n").length))}
                          />
                        ) : (
                          <InputGroupInput {...control} />
                        )}
                        {writable && (
                          <InputGroupAddon
                            align={long ? "block-end" : "inline-end"}
                            className={cn("gap-1", long && "justify-end")}
                          >
                            {actions}
                          </InputGroupAddon>
                        )}
                      </InputGroup>
                    );
                  })()}
                </div>
              </li>
            );
          })}
        </ul>
      </form>
      {relation.editable && (
        <SheetFooter className="flex-row items-center border-t-2 border-hairline">
          {!isNew && onDelete && (
            <Button type="button" variant="destructive" onClick={onDelete}>
              <Trash /> Delete
            </Button>
          )}
          <span className="ml-auto text-xs text-ink-muted">
            {edited > 0 ? `${edited} changed` : isNew ? "All defaults" : "No changes"}
          </span>
          <Button
            type="submit"
            form="row-inspector"
            disabled={saving || (!isNew && changed.length === 0)}
          >
            {isNew ? "Insert row" : "Save"}
          </Button>
        </SheetFooter>
      )}
    </>
  );
}
