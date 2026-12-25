import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@sequill/ui/components/atoms/toast.tsx";
import { DB_EXTENSION_RE, DB_FILE_ACCEPT, STORAGE_KEYS } from "@sequill/ui/constants/index.ts";
import { chooseFile } from "@sequill/ui/lib/choose-file.ts";
import { safeFileName } from "@sequill/ui/utils/data/export.ts";
import { saveFile } from "@sequill/ui/lib/save-file.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { getDialects, getSqlite } from "@sequill/ui/lib/sqlite/client.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { SAMPLE_DB_NAME, SAMPLE_DB_SQL } from "@sequill/ui/lib/sqlite/sample.ts";
import type { DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { removeKey } from "@sequill/ui/lib/storage.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import { queryKeys } from "./use-db";

/** Database-level actions shared by the sidebar, welcome screen, drop zone and command palette. */
export function useDbActions() {
  const client = useQueryClient();
  const setDb = useWorkspace((s) => s.setDb);

  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.dbs });

  const withToast = async <T>(
    loading: string,
    job: () => Promise<T>,
    success: (result: T) => string,
  ): Promise<T | null> => {
    const id = toast.loading(loading);
    try {
      const result = await job();
      toast.success(success(result), { id });
      return result;
    } catch (error) {
      toast.error(errorMessage(error), { id });
      return null;
    }
  };

  const activate = async (info: DbInfo | null) => {
    if (!info) return;
    await refresh();
    setDb(info.id);
  };

  const createEmpty = async (name: string) =>
    activate(
      await withToast(
        "Creating database",
        () => getSqlite().createDatabase(name.trim() || "Untitled"),
        (i) => `Created ${i.name}`,
      ),
    );

  const createDesign = async (name: string, dialect: string) =>
    activate(
      await withToast(
        "Creating design",
        () => getDialects().createDesign(name.trim() || "Untitled", dialect),
        (i) => `Created ${i.name}`,
      ),
    );

  const createSample = async () =>
    activate(
      await withToast(
        "Building the sample database",
        () => getSqlite().createDatabase(SAMPLE_DB_NAME, SAMPLE_DB_SQL),
        () => "Sample database ready",
      ),
    );

  /** Opens a database file where it is, so every change is saved to it; null: cancelled. */
  const openInPlace = async (open: () => Promise<DbInfo | null>) => {
    try {
      const info = await open();
      if (!info) return;
      toast.success(`Opened ${info.name}`, { description: `Changes save to ${info.path}` });
      await activate(info);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  /** Keeps a copy of a file in the app's storage and opens it. */
  const openCopy = async (file: File) => {
    const { importCopy } = getBackend().files;
    if (!importCopy) return;
    return activate(
      await withToast(
        `Opening ${file.name}`,
        () => importCopy(file),
        (i) => `Opened ${i.name}`,
      ),
    );
  };

  /**
   * "Open a file": the system's file picker, which opens the file where it is (no copy), or the
   * browser's, which keeps a copy; where there is neither, how to do it.
   */
  const pickFile = async () => {
    const { files } = getBackend();
    if (files.pick) return openInPlace(files.pick);
    if (files.importCopy) {
      const file = await chooseFile(DB_FILE_ACCEPT);
      return file && openCopy(file);
    }
    toast.error(files.hint("a file"));
  };

  // A dropped file is opened where it is too. Where the window can't say where it is, a
  // copy would leave the real file unchanged: keep a copy where the app says so, else say how
  // to open it instead.
  const openFile = async (file: File) => {
    const { files } = getBackend();
    const { openDropped } = files;
    if (openDropped) return openInPlace(() => openDropped(file));
    if (files.importCopy) return openCopy(file);
    toast.info(files.hint(file.name), {
      action: files.pick && { label: "Open a file…", onClick: () => void pickFile() },
    });
  };

  const download = (info: DbInfo) =>
    saveFile(
      `${safeFileName(info.name)}.sqlite`,
      async () => (await getSqlite().exportDatabase(info.id)) as BlobPart,
      "Preparing download",
    );

  const downloadDump = (info: DbInfo) =>
    saveFile(`${safeFileName(info.name)}.sql`, () => getSqlite().dump(info.id), "Writing SQL dump");

  /** Deletes a database Sequill keeps; a file opened in place only leaves the list. */
  const remove = async (info: DbInfo) => {
    const done = await withToast(
      info.path ? "Removing" : "Deleting",
      () =>
        getSqlite()
          .deleteDatabase(info.id)
          .then(() => true),
      () => (info.path ? `Removed ${info.name} from the list` : `Deleted ${info.name}`),
    );
    if (!done) return;
    // The list must be fresh before the open database is cleared: reopening the last
    // database would otherwise pick the one just removed from the old list.
    await refresh();
    if (useWorkspace.getState().dbId === info.id) setDb(null);
    client.removeQueries({ queryKey: queryKeys.data(info.id) });
    client.removeQueries({ queryKey: queryKeys.schema(info.id) });
    // Its schema page layout and colors go with it (the catalog drops its unsaved design).
    for (const key of [STORAGE_KEYS.visLayout, STORAGE_KEYS.visColors]) {
      removeKey(key + info.id);
    }
  };

  const rename = async (id: string, name: string) => {
    const info = await withToast(
      "Renaming",
      () => getSqlite().renameDatabase(id, name),
      (i) => `Renamed to ${i.name}`,
    );
    if (info) await refresh();
    return info !== null;
  };

  return {
    createEmpty,
    createDesign,
    createSample,
    pickFile,
    openFile,
    download,
    downloadDump,
    remove,
    rename,
  };
}

export function isDatabaseFile(file: File): boolean {
  return (
    DB_EXTENSION_RE.test(file.name) ||
    file.type === "application/vnd.sqlite3" ||
    file.type === "application/x-sqlite3"
  );
}

export function isDataFile(file: File): boolean {
  return /\.(csv|tsv|txt|json)$/i.test(file.name);
}
