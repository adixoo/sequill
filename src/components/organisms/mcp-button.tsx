import { Hint } from "@/components/atoms/tooltip";
import { useDialogs } from "@/store/dialogs";
import { cn } from "@/utils";
import { Button } from "@/components/atoms/button";
import { History } from "@/components/atoms/icons";

/** Opens the history of what agents did through sequill-cli. */
export function McpHistoryButton({ className }: { className?: string }) {
  const openDialog = useDialogs((s) => s.open);
  return (
    <Hint label="What agents did through sequill-cli">
      <Button
        variant="ghost"
        className={cn("gap-1.5", className)}
        aria-label="Agent history"
        onClick={() => openDialog({ kind: "mcpActivity" })}
      >
        <History />
        <span className="max-lg:hidden">History</span>
      </Button>
    </Hint>
  );
}
