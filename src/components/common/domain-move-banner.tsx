"use client";

import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  OLD_SITE_HOSTS,
  OLD_SITE_REDIRECT_DATE,
  OLD_SITE_URL,
  SITE_URL,
  STORAGE_KEYS,
  TAKEN_NAME_URL,
} from "@/lib/constants";
import { readJson, writeJson } from "@/lib/storage";

const subscribeNoop = () => () => {};
const readCollapsed = () => readJson(STORAGE_KEYS.moveBannerCollapsed, false);
const readOnOldSite = () =>
  (OLD_SITE_HOSTS as readonly string[]).includes(window.location.hostname);

const host = (url: string) => new URL(url).host;

/** A notice pinned to the bottom of every page: the app moved domains. Folds down to a pill, and remembers it. */
export function DomainMoveBanner() {
  // Stored choice and host are only known in the browser, so nothing renders on the server.
  const stored = useSyncExternalStore(subscribeNoop, readCollapsed, () => null);
  const onOldSite = useSyncExternalStore(subscribeNoop, readOnOldSite, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  if (stored === null) return null;
  const collapsed = choice ?? stored;
  const setCollapsed = (next: boolean) => {
    writeJson(STORAGE_KEYS.moveBannerCollapsed, next);
    setChoice(next);
  };

  if (collapsed) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="fixed bottom-3 left-3 z-40 shadow-(--shadow-float)"
        aria-expanded={false}
        onClick={() => setCollapsed(false)}
      >
        We moved to {host(SITE_URL)}
        <Icon icon={ArrowUp01Icon} data-icon="inline-end" />
      </Button>
    );
  }

  return (
    <aside
      id="domain-move-banner"
      aria-label="We moved"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-2xl items-start gap-3 rounded-xl border border-hairline bg-popover p-4 text-sm text-popover-foreground shadow-(--shadow-float)"
    >
      <div className="flex-1 space-y-1.5">
        <p className="font-semibold">
          {onOldSite ? "We're moving to " : `We moved from ${host(OLD_SITE_URL)} to `}
          <a href={SITE_URL} className="underline underline-offset-2">
            {host(SITE_URL)}
          </a>
        </p>
        <p className="text-muted-foreground">
          {onOldSite
            ? "Our name clashes with the creator of "
            : "Someone else has taken the Sequill name ("}
          <a href={TAKEN_NAME_URL} rel="noopener" className="underline underline-offset-2">
            {host(TAKEN_NAME_URL)}
          </a>
          {onOldSite ? "" : ")"}, so we&apos;re SequillDB now.{" "}
          {onOldSite ? (
            <>
              From {OLD_SITE_REDIRECT_DATE} this address redirects to {host(SITE_URL)}, and
              databases saved here can&apos;t be opened after that. Download the ones you&apos;re
              working on before then, and open the files on {host(SITE_URL)}.
            </>
          ) : (
            <>
              Databases you saved on{" "}
              <a href={OLD_SITE_URL} rel="noopener" className="underline underline-offset-2">
                {host(OLD_SITE_URL)}
              </a>{" "}
              are still there until {OLD_SITE_REDIRECT_DATE}: open it, download them, and open the
              files here.
            </>
          )}{" "}
          We apologise for the inconvenience.
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Collapse the notice"
        title="Collapse"
        aria-expanded
        aria-controls="domain-move-banner"
        onClick={() => setCollapsed(true)}
      >
        <Icon icon={ArrowDown01Icon} />
      </Button>
    </aside>
  );
}
