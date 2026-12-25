import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "@sequill/ui/hooks/use-db.ts";
import { getSqlite } from "@sequill/ui/lib/sqlite/client.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";

/** Waits for edits to pause before checking, so typing a name doesn't run SQLite per key. */
const CHECK_DELAY_MS = 300;

/**
 * Runs the design's SQL on a copy of the database's structure (no rows) as the person edits,
 * so SQLite's own errors show up before anything touches the database. Returns why saving
 * would fail, or null.
 */
export function useDesignCheck(dbId: string, statements: string[]): string | null {
  const [settled, setSettled] = useState(statements);
  useEffect(() => {
    const t = setTimeout(() => setSettled(statements), CHECK_DELAY_MS);
    return () => clearTimeout(t);
  }, [statements]);

  const check = useQuery({
    queryKey: queryKeys.designCheck(dbId, settled),
    queryFn: () => getSqlite().previewDesign(dbId, settled),
    enabled: settled.length > 0,
    placeholderData: keepPreviousData,
  });
  if (statements.length === 0) return null;
  if (check.error) return errorMessage(check.error);
  return check.data?.error ?? null;
}
