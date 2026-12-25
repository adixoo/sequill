"use client";

import { ArrowDown02Icon, Download01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import { DESKTOP_REPO } from "@/lib/constants";
import { filesFor, OS_NAMES, type ReleaseFile } from "@/lib/releases";
import { useDeviceOs } from "./use-device-os";

const BUTTON =
  "ln-press group inline-flex h-12 items-center gap-3 rounded-(--ln-radius) px-6 font-semibold";
const PRIMARY = `${BUTTON} bg-mint text-(--on-accent)`;
const SECONDARY = `${BUTTON} bg-raised text-ink`;

/** Jumps to the CLI's install steps further down the page. */
function CliLink() {
  return (
    <a href="#cli" className={SECONDARY}>
      Install the CLI
      <Icon icon={ArrowDown02Icon} className="size-5" />
    </a>
  );
}

/**
 * The header's actions, made for the visitor's system: its desktop installer
 * and the way to the CLI. Phones and tablets (Android included, though it may
 * report Linux) get the browser install instead, and an unknown system, or the
 * static page before script runs, gets the list of every system.
 */
export function OsActions({ files }: { files: readonly ReleaseFile[] }) {
  const os = useDeviceOs();

  if (os === "mobile") {
    return (
      <div className="flex flex-col items-start gap-3">
        <a href="#browser" className={PRIMARY}>
          Install from the browser
          <Icon icon={ArrowDown02Icon} className="size-5" />
        </a>
        <p className="text-ink-soft">
          The desktop app and the CLI run on Windows, macOS and Linux.
        </p>
      </div>
    );
  }

  const installer = os && filesFor(files, os).main;
  return (
    <div className="flex flex-wrap gap-3">
      {os ? (
        <a href={installer ? installer.url : DESKTOP_REPO.releasesUrl} className={PRIMARY}>
          Download for {OS_NAMES[os]}
          <Icon icon={Download01Icon} className="size-5" />
        </a>
      ) : (
        <a href="#platforms" className={PRIMARY}>
          Choose your system
          <Icon icon={ArrowDown02Icon} className="size-5" />
        </a>
      )}
      <CliLink />
    </div>
  );
}
