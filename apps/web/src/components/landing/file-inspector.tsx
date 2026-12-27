"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type DragEvent } from "react";
import { Mark, Note } from "./lazy";
import { DB_FILE_ACCEPT } from "@sequill/ui/constants/index.ts";
import { formatBytes, formatCount } from "@sequill/ui/utils/data/format.ts";
import { handOffFile } from "@/lib/pending-file";
import { readSqliteHeader, type SchemaKind } from "@/lib/sqlite/file-header";
import { cn } from "@/lib/utils";
import { SAMPLE_FILE } from "./sample-data";
import { Tile } from "./tile";

type State =
  | { kind: "example" }
  | { kind: "opening"; name: string }
  | { kind: "error"; name: string; message: string };

const KIND_LABEL: Record<SchemaKind, [string, string]> = {
  table: ["table", "tables"],
  view: ["view", "views"],
  index: ["index", "indexes"],
  trigger: ["trigger", "triggers"],
};

function countLabel(n: number, kind: SchemaKind): string {
  return `${formatCount(n)} ${KIND_LABEL[kind][n === 1 ? 0 : 1]}`;
}

/**
 * The page's live thing: choose or drop a SQLite file and it opens in the
 * editor, with no upload. The header is checked here first, so a file that
 * isn't SQLite is turned away on this page. Until then it shows the sample.
 */
export function FileInspector() {
  const inputId = useId();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "example" });
  const [dragging, setDragging] = useState(false);

  const read = async (file: File) => {
    setState({ kind: "opening", name: file.name });
    try {
      await readSqliteHeader(file);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The file couldn’t be read.";
      setState({ kind: "error", name: file.name, message });
      return;
    }
    handOffFile(file);
    router.push("/app");
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void read(file);
  };

  return (
    <Tile
      tone="raised"
      className={cn(
        "flex min-h-[420px] flex-col gap-6 transition-colors duration-200",
        dragging && "bg-mint-wash",
      )}
      onDragOver={(e: DragEvent) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="flex flex-col gap-2">
        <h3 className="ln-statement font-semibold">Try your own file</h3>
        <p className="text-ink-soft">
          Choose a .sqlite or .db file, or drop one here, and it opens in the editor.
        </p>
      </div>

      <div className="relative flex flex-wrap items-center gap-4">
        <label
          htmlFor={inputId}
          className="ln-press inline-flex h-12 cursor-pointer items-center rounded-(--ln-radius) bg-ink px-5 font-semibold text-canvas has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sky-ink"
        >
          Choose a database file
          <input
            id={inputId}
            type="file"
            accept={DB_FILE_ACCEPT}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(file);
              e.target.value = "";
            }}
          />
        </label>
        <span aria-hidden className="flex items-end gap-1 max-sm:hidden">
          <Mark name="curve" className="w-16 -translate-y-1 -scale-x-100" delay={0.4} />
          <Note delay={1} className="text-2xl md:text-3xl">
            it stays on your device
          </Note>
        </span>
      </div>

      <div aria-live="polite" className="flex flex-1 flex-col justify-end">
        <Result state={state} />
      </div>
    </Tile>
  );
}

function Result({ state }: { state: State }) {
  if (state.kind === "opening") return <p>Opening {state.name} in the editor…</p>;
  if (state.kind === "error") {
    return (
      <p className="text-rose-ink">
        <span className="font-semibold">{state.name}:</span> {state.message}
      </p>
    );
  }
  return <Facts />;
}

/** The sample file's facts: counts, header facts and the table names. */
function Facts() {
  const { name, size, report } = SAMPLE_FILE;
  const { header, schema } = report;
  const counts = (Object.keys(KIND_LABEL) as SchemaKind[]).map((kind) =>
    countLabel(schema.filter((e) => e.kind === kind).length, kind),
  );
  const facts = [
    ["Size", formatBytes(size)],
    ["Pages", `${formatCount(header.pageCount)} × ${formatBytes(header.pageSize)}`],
    ["Journal", header.journal === "WAL" ? "Write-ahead log" : "Rollback"],
    ["Text", header.encoding],
    ["Last written by", `SQLite ${header.sqliteVersion}`],
    ["User version", String(header.userVersion)],
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold break-all">
        <span className="font-normal text-ink-soft">For example: </span>
        {name}
        <span className="font-normal text-ink-soft"> {counts.join(", ")}</span>
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink-soft">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <ul aria-label="Tables" className="flex flex-wrap gap-1.5">
        {schema
          .filter((e) => e.kind === "table")
          .map((t) => (
            <li key={t.name} className="rounded-xs bg-surface px-2 py-0.5 break-all">
              {t.name}
            </li>
          ))}
      </ul>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-ink-soft">
          The editor’s sample database. Choose a file to open yours.
        </span>
        <Link
          href="/app"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          Open the editor
        </Link>
      </p>
    </div>
  );
}
