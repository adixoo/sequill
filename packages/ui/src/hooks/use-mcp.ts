/** React Query bindings for the MCP switches and the history of what AI assistants did. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { queryKeys } from "@sequill/ui/hooks/use-db.ts";
import type { AgentApi, McpApi } from "@sequill/ui/types/lib/backend.ts";
import type { McpStatus } from "@sequill/ui/types/lib/mcp.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";

/** The MCP server's switches; only parts of the UI that are shown with MCP ask for them. */
function mcp(): McpApi {
  const { mcp } = getBackend();
  if (!mcp) throw new Error("This app has no MCP server");
  return mcp;
}

function agents(): AgentApi {
  const { agents } = getBackend();
  if (!agents) throw new Error("This app keeps no assistant history");
  return agents;
}

/** How many calls the history shows at most. */
const MCP_ACTIVITY_LIMIT = 500;

/** Whether MCP access is on, and how clients start the server. */
export function useMcpStatus() {
  return useQuery({ queryKey: queryKeys.mcp, queryFn: () => mcp().status() });
}

/** Changes one MCP setting, then shows the new status and says what it means. */
function useMcpSetting<T>(
  change: (value: T) => Promise<McpStatus>,
  said: (s: McpStatus) => string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async (status) => {
      client.setQueryData(queryKeys.mcp, status);
      await client.invalidateQueries({ queryKey: queryKeys.mcpActivity });
      toast.success(said(status));
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useSetMcpEnabled() {
  return useMcpSetting(
    (on: boolean) => mcp().setEnabled(on),
    (s) => (s.enabled ? "Assistants can now use Sequill" : "Assistants can no longer use Sequill"),
  );
}

export function useSetMcpAllowChanges() {
  return useMcpSetting(
    (on: boolean) => mcp().setAllowChanges(on),
    (s) => (s.allowChanges ? "Assistants can now make changes" : "Assistants can now only read"),
  );
}

export function useSetMcpHistoryDays() {
  return useMcpSetting(
    (days: number | null) => mcp().setHistoryDays(days),
    (s) =>
      s.historyDays === null
        ? "Assistant history is kept until you clear it"
        : `Assistant history is kept for ${s.historyDays} ${s.historyDays === 1 ? "day" : "days"}`,
  );
}

/** What AI assistants did, newest first. Refreshed when another process records a call. */
export function useMcpActivity() {
  return useQuery({
    queryKey: queryKeys.mcpActivity,
    queryFn: () => agents().activity(MCP_ACTIVITY_LIMIT),
  });
}

export function useClearMcpActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => agents().clearActivity(),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.mcpActivity });
      toast.success(`${agents().who} history cleared`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** Adds Sequill to one assistant; the dialog shows the outcome next to the button. */
export function useInstallMcp() {
  return useMutation({ mutationFn: (client: string) => mcp().install(client) });
}
