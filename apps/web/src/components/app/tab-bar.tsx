"use client";

import {
  Cancel01Icon,
  CommandLineIcon,
  CopyPlusIcon,
  PlusSignIcon,
  TableIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Icon } from "@/components/ui/icon";
import { ScrollStrip } from "@/components/ui/scroll-strip";
import type { Schema } from "@/lib/sqlite/types";
import { useSavedQueries } from "@/lib/store/saved-queries";
import { useWorkspace } from "@/lib/store/workspace";
import { cn } from "@/lib/utils";

/** The open tables and queries, above the content; hidden while nothing is open. */
export function TabBar({ schema }: { schema: Schema | undefined }) {
  const { tabs, activeTabId, setActiveTab, closeTab, closeOtherTabs, closeTabsToRight, openQuery } =
    useWorkspace();
  const views = new Set(schema?.views.map((v) => v.name));
  const savedQueries = useSavedQueries((s) => s.queries);
  const savedSql = new Map(savedQueries.map((q) => [q.id, q.sql]));
  const listRef = useRef<HTMLDivElement>(null);

  // The strip has no scrollbar, so bring the active tab into view whenever it changes.
  useEffect(() => {
    listRef.current
      ?.querySelector('[role="tab"][aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeTabId, tabs.length]);

  if (tabs.length === 0) return null;
  return (
    <div className="flex h-10 shrink-0 items-stretch border-b border-hairline bg-canvas">
      <ScrollStrip
        fade="raised"
        scrollLabel="tabs"
        scrollRef={listRef}
        role="tablist"
        aria-label="Open tabs"
        className="items-stretch"
      >
        {tabs.map((tab, index) => {
          const active = tab.id === activeTabId;
          const icon =
            tab.kind === "query" ? CommandLineIcon : views.has(tab.table) ? ViewIcon : TableIcon;
          const title = tab.kind === "query" ? tab.title : tab.table;
          return (
            <ContextMenu key={tab.id}>
              <ContextMenuTrigger asChild>
                <div
                  className={cn(
                    "group/tab relative flex max-w-56 shrink-0 items-center border-r border-hairline",
                    active ? "bg-surface" : "hover:bg-zebra",
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    onAuxClick={(e) => e.button === 1 && closeTab(tab.id)}
                    className="flex h-full min-w-0 items-center gap-2 pr-8 pl-3 text-sm outline-none focus-visible:bg-zebra"
                  >
                    <Icon
                      icon={icon}
                      className={cn(
                        "size-3.5 shrink-0",
                        active
                          ? tab.kind === "query"
                            ? "text-lilac-ink"
                            : "text-sky-ink"
                          : "text-ink-muted",
                      )}
                    />
                    <span
                      className={cn("truncate", active ? "font-medium text-ink" : "text-ink-soft")}
                    >
                      {title}
                    </span>
                    {tab.kind === "query" &&
                      tab.savedId &&
                      savedSql.get(tab.savedId) !== tab.sql && (
                        <>
                          <span
                            aria-hidden
                            className="rounded-pill size-1.5 shrink-0 bg-lilac-ink"
                          />
                          <span className="sr-only">(unsaved changes)</span>
                        </>
                      )}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeTab(tab.id)}
                    aria-label={`Close ${title}`}
                    className={cn(
                      "absolute right-1.5 flex size-5 items-center justify-center rounded-xs text-ink-muted outline-none hover:bg-raised focus-visible:opacity-100",
                      active ? "opacity-100" : "opacity-0 group-hover/tab:opacity-100",
                    )}
                  >
                    <Icon icon={Cancel01Icon} className="size-3.5" />
                  </button>
                  {active && (
                    <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-ink" />
                  )}
                </div>
              </ContextMenuTrigger>
              <ContextMenuContent className="w-52">
                <ContextMenuItem onSelect={() => closeTab(tab.id)}>
                  <Icon icon={Cancel01Icon} /> Close
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={tabs.length === 1}
                  onSelect={() => closeOtherTabs(tab.id)}
                >
                  Close others
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={index === tabs.length - 1}
                  onSelect={() => closeTabsToRight(tab.id)}
                >
                  Close tabs to the right
                </ContextMenuItem>
                {tab.kind === "query" && (
                  <>
                    <ContextMenuSeparator />
                    <ContextMenuItem onSelect={() => openQuery(tab.sql)}>
                      <Icon icon={CopyPlusIcon} /> Duplicate query
                    </ContextMenuItem>
                  </>
                )}
              </ContextMenuContent>
            </ContextMenu>
          );
        })}
        <Button
          variant="ghost"
          size="icon-sm"
          className="m-auto ml-1 shrink-0"
          aria-label="New query"
          onClick={() => openQuery()}
        >
          <Icon icon={PlusSignIcon} />
        </Button>
      </ScrollStrip>
    </div>
  );
}
