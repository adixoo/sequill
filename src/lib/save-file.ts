/** Downloads a file the app made (an export) through the browser. */
import { toast } from "@/components/atoms/toast";
import { errorMessage } from "@/lib/sqlite/errors";
import { saveExport } from "@/lib/sqlite/desktop";

/**
 * Downloads `content` as `fileName`. `content` is made first, behind a `loading` toast when one
 * is given. Never throws: the outcome or the error shows as a toast.
 */
export async function saveFile(
  fileName: string,
  content: () => BlobPart | Promise<BlobPart>,
  loading?: string,
): Promise<void> {
  const id = loading ? toast.loading(loading) : undefined;
  try {
    const bytes = new Uint8Array(await new Blob([await content()]).arrayBuffer());
    await saveExport(fileName, bytes);
    toast.success(`Downloaded ${fileName}`, { id });
  } catch (error) {
    toast.error(errorMessage(error), { id });
  }
}
