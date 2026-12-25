"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { OLD_SITE_URL } from "@/lib/constants";
import { receiveFromOldSite, type MoveResult } from "@/lib/site-move";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";

type Status =
  { kind: "waiting" } | { kind: "done"; result: MoveResult } | { kind: "error"; message: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function summary(result: MoveResult): string {
  const moved = `Moved ${plural(result.moved, "database")} and your settings.`;
  return result.skipped
    ? `${moved} ${plural(result.skipped, "database")} ${result.skipped === 1 ? "was" : "were"} already here.`
    : moved;
}

/** The new site's end of the move: takes the databases from the old-site tab that opened it. */
export function MoveReceiver() {
  const [status, setStatus] = useState<Status>({ kind: "waiting" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const opener = window.opener as Window | null;
    const moving = opener
      ? receiveFromOldSite(opener)
      : Promise.reject(
          new Error(
            `Nothing to move. Open ${new URL(OLD_SITE_URL).host} and use its "Move my databases" button.`,
          ),
        );
    moving.then(
      (result) => setStatus({ kind: "done", result }),
      (error) => setStatus({ kind: "error", message: errorMessage(error) }),
    );
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div role="status" className="flex max-w-md flex-col items-start gap-4">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-ink">
          {status.kind === "done"
            ? "Your databases are here"
            : status.kind === "error"
              ? "The move didn't finish"
              : "Moving your databases…"}
        </h1>
        <p className="text-sm leading-relaxed text-ink-soft">
          {status.kind === "done"
            ? summary(status.result)
            : status.kind === "error"
              ? status.message
              : "Keep the other tab open while they are copied to this site."}
        </p>
        {status.kind === "done" && (
          <Button asChild>
            <Link href="/app">Open the editor</Link>
          </Button>
        )}
      </div>
    </main>
  );
}
