/** React Query bindings for where exports and downloads are saved (desktop app only). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/atoms/toast";
import { queryKeys } from "@/hooks/use-db";
import { chooseExportFolder, exportSettings, setExportAsk } from "@/lib/sqlite/desktop";
import { errorMessage } from "@/lib/sqlite/errors";
import type { ExportSettings } from "@/types/lib/sqlite/desktop";

export function useExportSettings() {
  return useQuery({ queryKey: queryKeys.exportSettings, queryFn: exportSettings });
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
  return useExportSetting(setExportAsk);
}

/** Opens the system's folder picker for the export folder. */
export function useChooseExportFolder() {
  return useExportSetting<void>(() => chooseExportFolder());
}
