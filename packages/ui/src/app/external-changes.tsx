import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryKeys } from "@sequill/ui/hooks/use-db.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { useSavedQueries } from "@sequill/ui/store/saved-queries.ts";

/**
 * Refreshes lists, grids, schemas and saved queries when something outside the app (an AI assistant,
 * a sequill-cli command) changes the databases. Renders nothing.
 */
export function ExternalChanges() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      getBackend().watchChanges(({ catalog, database }) => {
        if (catalog) {
          // The catalog holds the database list, the saved queries and the MCP history (schema
          // designs reload themselves: `features/vis/lib/drafts.ts`).
          void queryClient.invalidateQueries({ queryKey: queryKeys.dbs });
          void queryClient.invalidateQueries({ queryKey: queryKeys.mcpActivity });
          void useSavedQueries.getState().reload();
        }
        if (database) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.schema(database) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.data(database) });
        }
      }),
    [queryClient],
  );
  return null;
}
