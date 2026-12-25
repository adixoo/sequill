"use client";

import {
  CommandLineIcon,
  FolderOpenIcon,
  PlusSignIcon,
  SparklesIcon,
  TableIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { m } from "motion/react";
import { Mark, Note } from "@/components/common/pastel/annotation";
import { Button } from "@/components/ui/button";
import { Icon, type IconSvgElement } from "@/components/ui/icon";
import { Kbd } from "@/components/ui/kbd";
import { useDbActions } from "@/hooks/use-db-actions";
import { useTableCount } from "@/hooks/use-db";
import { formatCount } from "@/lib/data/format";
import { DB_FILE_ACCEPT } from "@/lib/constants";
import { enter } from "@/lib/motion";
import type { RelationInfo, Schema } from "@/lib/sqlite/types";
import { useDialogs } from "@/lib/store/dialogs";
import { useWorkspace } from "@/lib/store/workspace";

/** Shown when no database is open. */
export function NoDatabase() {
  const actions = useDbActions();
  const openDialog = useDialogs((s) => s.open);
  return (
    <div
      data-density="comfortable"
      className="flex flex-1 items-center justify-center overflow-y-auto bg-canvas p-6"
    >
      <m.div {...enter()} className="flex max-w-lg flex-col items-start gap-6">
        <h1 className="text-4xl leading-none font-bold tracking-[-0.035em] text-ink md:text-5xl">
          Open a database to begin
        </h1>
        <p className="text-base leading-relaxed text-ink-soft">
          Files stay in this browser&apos;s private storage. Nothing is uploaded, and it all keeps
          working offline.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" asChild>
            <label className="cursor-pointer">
              <Icon icon={FolderOpenIcon} /> Open a .sqlite file
              <input
                type="file"
                accept={DB_FILE_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void actions.openFile(file);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
          <Button size="lg" variant="outline" onClick={() => openDialog({ kind: "newDatabase" })}>
            <Icon icon={PlusSignIcon} /> New empty
          </Button>
          <Button size="lg" variant="ghost" onClick={() => void actions.createSample()}>
            <Icon icon={SparklesIcon} /> Try the sample
          </Button>
        </div>
        {/*
          The arrow rises from the note and points up at "Open a .sqlite file". Dropping
          files is a mouse thing, so touch devices don't get the hint.
        */}
        <div className="relative -mt-4 flex items-end gap-1 pl-6 pointer-coarse:hidden">
          <Mark name="rise" className="w-8 shrink-0" delay={0.5} />
          {/* Lowered so the arrow's tail meets the middle of the text. */}
          <Note delay={1.1} size="sm" className="translate-y-2.5">
            or drop a file anywhere
          </Note>
        </div>
      </m.div>
    </div>
  );
}

/** How many tables and views the start screen lists; the palette (Ctrl K) reaches the rest. */
const LISTED_RELATIONS = 8;

/** A large start-screen action: an icon in a neutral circle, a title and one line on what it does. */
function ActionCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: IconSvgElement;
  title: string;
  description: string;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-start gap-3 rounded-xl border border-hairline bg-surface p-4 text-left transition-[background-color,border-color,scale] duration-150 outline-none focus-visible:border-ink focus-visible:ring-3 focus-visible:ring-ink/15 active:scale-[0.98] [@media(hover:hover)]:hover:border-strong [@media(hover:hover)]:hover:bg-raised"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-raised text-ink ring-1 ring-hairline">
        <Icon icon={icon} className="size-4.5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 pt-0.5">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-sm text-ink-soft">{description}</span>
      </span>
    </button>
  );
}

/** One table or view on the start screen: icon, name, a hairline leader and its row count. */
function RelationRow({
  dbId,
  relation,
  onOpen,
}: {
  dbId: string;
  relation: RelationInfo;
  onOpen(): void;
}) {
  // The sidebar asks for the same counts, so this reads its cache.
  const count = useTableCount(dbId, relation.name, relation.kind !== "virtual");
  const view = relation.kind === "view";
  return (
    <li className="-mx-2">
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full items-center gap-4 rounded-xl p-2 text-left transition-colors duration-150 outline-none focus-visible:bg-raised focus-visible:ring-3 focus-visible:ring-ink/15 [@media(hover:hover)]:hover:bg-raised"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-md border border-hairline text-ink-muted transition-colors duration-150 group-hover:text-ink">
          <Icon icon={view ? ViewIcon : TableIcon} className="size-4" />
        </span>
        <span className="truncate text-sm font-medium text-ink">{relation.name}</span>
        <span aria-hidden className="h-px min-w-6 flex-1 bg-hairline" />
        <span className="pn-tnum shrink-0 text-sm text-ink-muted">
          {view && "view"}
          {view && count.data !== undefined && " · "}
          {count.data !== undefined &&
            `${formatCount(count.data)} ${count.data === 1 ? "row" : "rows"}`}
        </span>
      </button>
    </li>
  );
}

/** Shown when a database is open but no tab is: start actions and the tables to open. */
export function NoTab({ schema }: { schema: Schema | undefined }) {
  const dbId = useWorkspace((s) => s.dbId);
  const openTable = useWorkspace((s) => s.openTable);
  const openQuery = useWorkspace((s) => s.openQuery);
  const openDialog = useDialogs((s) => s.open);
  const all = [...(schema?.tables ?? []), ...(schema?.views ?? [])];
  const listed = all.slice(0, LISTED_RELATIONS);
  const hidden = all.length - listed.length;
  return (
    <div data-density="comfortable" className="flex flex-1 overflow-y-auto bg-canvas p-6">
      <m.div {...enter()} className="@container m-auto flex w-full max-w-2xl flex-col gap-10 py-8">
        <h2 className="sr-only">Pick a table, or ask the data a question</h2>
        <div className="grid gap-3 @lg:grid-cols-2">
          <ActionCard
            icon={CommandLineIcon}
            title="New query"
            description="Write SQL and run it against this database"
            onClick={() => openQuery()}
          />
          <ActionCard
            icon={PlusSignIcon}
            title="New table"
            description="Design its columns, keys and defaults"
            onClick={() => openDialog({ kind: "createTable" })}
          />
        </div>

        {dbId && listed.length > 0 && (
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-ink">Tables</h3>
            <ul className="flex flex-col">
              {listed.map((relation) => (
                <RelationRow
                  key={relation.name}
                  dbId={dbId}
                  relation={relation}
                  onOpen={() => openTable(relation.name)}
                />
              ))}
            </ul>
            {/* A keyboard shortcut: not shown on touch devices, which usually have no keyboard. */}
            <p className="flex items-center gap-2 text-sm text-ink-muted pointer-coarse:hidden">
              <Kbd>Ctrl K</Kbd>
              {hidden > 0
                ? `opens the other ${formatCount(hidden)}, or any action.`
                : "jumps to any table or action."}
            </p>
          </section>
        )}
      </m.div>
    </div>
  );
}
