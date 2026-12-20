/** React Query bindings for the history of what agents did. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/atoms/toast";
import { queryKeys } from "@/hooks/use-db";
import { clearMcpActivity, mcpActivity } from "@/lib/sqlite/desktop";
import { errorMessage } from "@/lib/sqlite/errors";

/** How many calls the history shows at most. */
const MCP_ACTIVITY_LIMIT = 500;

/** What agents did, newest first. Refreshed when another process records a command. */
export function useMcpActivity() {
  return useQuery({
    queryKey: queryKeys.mcpActivity,
    queryFn: () => mcpActivity(MCP_ACTIVITY_LIMIT),
  });
}

export function useClearMcpActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: clearMcpActivity,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.mcpActivity });
      toast.success("Agent history cleared");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
