"use client";

import { ArrowDown01Icon, ArrowUp01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { Icon } from "@/components/ui/icon";
import {
  MOVE_PATH,
  OLD_SITE_HOSTS,
  OLD_SITE_REDIRECT_DATE,
  OLD_SITE_URL,
  SITE_URL,
  STORAGE_KEYS,
  TAKEN_NAME_URL,
  VFS_DIRECTORY,
} from "@/lib/constants";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { readJson, writeJson } from "@sequill/ui/lib/storage.ts";

const subscribeNoop = () => () => {};
const readCollapsed = () => readJson(STORAGE_KEYS.moveBannerCollapsed, false);
const readDismissed = () => readJson(STORAGE_KEYS.moveBannerDismissed, false);
const readOnOldSite = () =>
  (OLD_SITE_HOSTS as readonly string[]).includes(window.location.hostname);

const host = (url: string) => new URL(url).host;

/** This page's address on the new domain. */
const onNewSite = () =>
  new URL(window.location.pathname + window.location.search + window.location.hash, SITE_URL).href;

/** True when this domain may hold databases that haven't been moved to the new one yet. */
async function hasUnmovedData(): Promise<boolean> {
  if (readJson(STORAGE_KEYS.movedToNewSite, false)) return false;
  try {
    // The app makes this folder the first time it opens its storage.
    await (await navigator.storage.getDirectory()).getDirectoryHandle(VFS_DIRECTORY);
    return true;
  } catch {
    // No folder (NotFoundError), or no browser storage at all: nothing was ever saved here.
    return false;
  }
}

/**
 * A notice pinned to the bottom of every page: the app moved domains. Folds down to a pill,
 * and on the new domain can be closed for good; both are remembered.
 */
export function DomainMoveBanner() {
  // Stored choice and host are only known in the browser, so nothing renders on the server.
  const stored = useSyncExternalStore(subscribeNoop, readCollapsed, () => null);
  const onOldSite = useSyncExternalStore(subscribeNoop, readOnOldSite, () => false);
  const dismissedBefore = useSyncExternalStore(subscribeNoop, readDismissed, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);

  // Old domains send visitors (and search engines) to the new one, unless they have databases to move.
  useEffect(() => {
    if (!onOldSite) return;
    void hasUnmovedData().then((unmoved) => {
      if (!unmoved) window.location.replace(onNewSite());
    });
  }, [onOldSite]);

  // The old domains keep it: closing it there would hide the only way to move the databases.
  const closable = !onOldSite;
  if (stored === null || (closable && (dismissed || dismissedBefore))) return null;
  const collapsed = choice ?? stored;
  const setCollapsed = (next: boolean) => {
    writeJson(STORAGE_KEYS.moveBannerCollapsed, next);
    setChoice(next);
  };
  const dismiss = () => {
    writeJson(STORAGE_KEYS.moveBannerDismissed, true);
    setDismissed(true);
  };

  const move = () => {
    // Opened right in the click, or the browser blocks it as a pop-up.
    const target = window.open(new URL(MOVE_PATH, SITE_URL).href, "_blank");
    if (!target) {
      setMoveError("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
      return;
    }
    setMoving(true);
    setMoveError(null);
    import("@/lib/site-move")
      .then(({ sendToNewSite }) => sendToNewSite(target))
      .then(
        () => {
          writeJson(STORAGE_KEYS.movedToNewSite, true);
          window.location.replace(onNewSite());
        },
        (error) => {
          setMoving(false);
          setMoveError(errorMessage(error));
        },
      );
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
        {onOldSite ? "We're moving to" : "We moved to"} {host(SITE_URL)}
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
              databases saved here can&apos;t be opened after that. Move them there before then: it
              takes one click and keeps your settings too.
            </>
          ) : (
            <>
              Databases you saved on{" "}
              <a href={OLD_SITE_URL} rel="noopener" className="underline underline-offset-2">
                {host(OLD_SITE_URL)}
              </a>{" "}
              are still there until {OLD_SITE_REDIRECT_DATE}: open it and use &ldquo;Move my
              databases&rdquo; to bring them here in one click.
            </>
          )}{" "}
          We apologise for the inconvenience.
        </p>
        {onOldSite && (
          <div className="flex flex-col items-start gap-1.5 pt-1.5">
            <Button size="sm" onClick={move} disabled={moving}>
              {moving ? "Moving your databases…" : `Move my databases to ${host(SITE_URL)}`}
            </Button>
            {moveError && (
              <p role="alert" className="text-destructive">
                {moveError}
              </p>
            )}
          </div>
        )}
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
      {closable && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close the notice for good"
          title="Close for good"
          onClick={dismiss}
        >
          <Icon icon={Cancel01Icon} />
        </Button>
      )}
    </aside>
  );
}
