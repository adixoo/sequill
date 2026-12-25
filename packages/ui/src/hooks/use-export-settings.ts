/** React Query bindings for where exports and downloads are saved (desktop app only). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { queryKeys } from "@sequill/ui/hooks/use-db.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import type { ExportFolderApi, ExportSettings } from "@sequill/ui/types/lib/backend.ts";

/** Only parts of the UI that are shown with an export folder ask for it. */
function exportFolder(): ExportFolderApi {
  const { exportFolder } = getBackend();
  if (!exportFolder) throw new Error("This app has no export folder");
  return exportFolder;
}

export function useExportSettings() {
  return useQuery({ queryKey: queryKeys.exportSettings, queryFn: () => exportFolder().settings() });
}

/** Changes one export setting and shows the new settings; null (a cancelled picker) keeps them. */
function useExportSetting<T>(change: (value: T) => Promise<ExportSettings | null>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: (settings) => {
      if (settings) client.setQueryData(queryKeys.exportSettings, settings);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useSetExportAsk() {
  return useExportSetting((ask: boolean) => exportFolder().setAsk(ask));
}

/** Opens the system's folder picker for the export folder. */
export function useChooseExportFolder() {
  return useExportSetting<void>(() => exportFolder().choose());
}
