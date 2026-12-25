/** Saves a file the app made (an export, a download) on this computer and says where it went. */
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { saveExport } from "@sequill/ui/lib/sqlite/desktop.ts";

/**
 * Saves `content` as `fileName` in the export folder, or where the person picks when the
 * settings say to ask every time. `content` is made first, behind a `loading` toast when one
 * is given. Never throws: the outcome, a cancel or the error shows as a toast.
 */
export async function saveFile(
  fileName: string,
  content: () => BlobPart | Promise<BlobPart>,
  loading?: string,
): Promise<void> {
  const id = loading ? toast.loading(loading) : undefined;
  try {
    const bytes = new Uint8Array(await new Blob([await content()]).arrayBuffer());
    const path = await saveExport(fileName, bytes);
    if (path) toast.success(`Saved ${fileName}`, { id, description: path });
    else if (id !== undefined) toast.dismiss(id);
  } catch (error) {
    toast.error(errorMessage(error), { id });
  }
}
