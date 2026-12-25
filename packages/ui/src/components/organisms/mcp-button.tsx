import { Hint } from "@sequill/ui/components/atoms/tooltip.tsx";
import { useMcpStatus } from "@sequill/ui/hooks/use-mcp.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { useDialogs } from "@sequill/ui/store/dialogs.ts";
import { cn } from "@sequill/ui/utils/index.ts";
import { Badge } from "@sequill/ui/components/atoms/badge.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { History } from "@sequill/ui/components/atoms/icons.tsx";

/** Badge tone per state: mint on, butter read only, rose off. */
const STATE_TONES = { on: "mint", "read only": "butter", off: "rose" } as const;

/** Shows what AI assistants may do with the databases and opens the MCP guide, in apps with MCP. */
export function McpButton({ className }: { className?: string }) {
  return getBackend().mcp ? <McpStatusButton className={className} /> : null;
}

function McpStatusButton({ className }: { className?: string }) {
  const status = useMcpStatus();
  const openDialog = useDialogs((s) => s.open);
  const on = status.data?.enabled ?? false;
  const state = !on ? "off" : status.data?.allowChanges ? "on" : "read only";
  const meaning = !on
    ? "assistants can't use Sequill"
    : status.data?.allowChanges
      ? "assistants can read and make changes"
      : "assistants can only read";
  return (
    <Hint label={`MCP: ${meaning}`}>
      <Button
        variant="ghost"
        className={cn("gap-2", className)}
        aria-label={`MCP: ${meaning}. Open the AI assistant settings`}
        onClick={() => openDialog({ kind: "mcp" })}
      >
        MCP
        <Badge variant={STATE_TONES[state]}>{state}</Badge>
      </Button>
    </Hint>
  );
}

/** Opens the history of what AI assistants did, in apps that keep one. */
export function McpHistoryButton({ className }: { className?: string }) {
  const openDialog = useDialogs((s) => s.open);
  const { agents } = getBackend();
  if (!agents) return null;
  return (
    <Hint label={agents.what}>
      <Button
        variant="ghost"
        className={cn("gap-1.5", className)}
        aria-label={`${agents.who} history`}
        onClick={() => openDialog({ kind: "mcpActivity" })}
      >
        <History />
        <span className="max-lg:hidden">History</span>
      </Button>
    </Hint>
  );
}
