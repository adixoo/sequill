import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ExternalChanges } from "./external-changes";
import { appConfig } from "@sequill/ui/lib/app-config.ts";
import { Toaster } from "@sequill/ui/components/atoms/toast.tsx";
import { TooltipProvider } from "@sequill/ui/components/atoms/tooltip.tsx";

/** Providers for pages that talk to SQLite (editor, visualizer). */
export function AppProviders({ children }: { children: ReactNode }) {
  const { Extras } = appConfig;
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false, staleTime: 5_000 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        {children}
        <ExternalChanges />
        {Extras && <Extras />}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
