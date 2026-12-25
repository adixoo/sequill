/** The desktop app's backend: the Rust engine through Tauri commands (`src-tauri/src/commands.rs`). */
import { NAME_HEADER, nativeBackend } from "@sequill/ui/lib/native-backend.ts";
import type { Backend } from "@sequill/ui/types/lib/backend.ts";
import type { DbInfo } from "@sequill/ui/types/lib/sqlite/types.ts";
import { invoke as tauriInvoke, type InvokeArgs, type InvokeOptions } from "@tauri-apps/api/core";
import { listen, once } from "@tauri-apps/api/event";

/** What the events in `src-tauri/src/watch.rs` start with. */
const EVENT_PREFIX = "sequill://";
/** Match `DROP_MESSAGE` and `DROP_EVENT` in `src-tauri/src/file_drop.rs`. */
const DROP_MESSAGE = "sequill:open-dropped";
const DROP_EVENT = "sequill://dropped";

/** WebView2's bridge to the app (Windows), which can pass `File` objects along with a message. */
interface WebView2Bridge {
  postMessageWithAdditionalObjects?(message: string, objects: File[]): void;
}

/** The app's answer to a dropped database file (`Dropped` in `src-tauri/src/file_drop.rs`). */
interface DroppedDatabase {
  info: DbInfo | null;
  error: string | null;
}

/**
 * Calls a command. Tauri rejects with the command's error text (a string); it becomes an
 * Error here, so pages read `.message` like any other error.
 */
function invoke<T>(command: string, args?: InvokeArgs, options?: InvokeOptions): Promise<T> {
  return tauriInvoke<T>(command, args, options).catch((error: unknown) => {
    throw error instanceof Error ? error : new Error(String(error));
  });
}

const native = nativeBackend({
  invoke: (command, args) => invoke(command, args),
  invokeBytes: async (command, args) => new Uint8Array(await invoke<ArrayBuffer>(command, args)),
  send: (command, bytes, headers) => invoke(command, bytes, { headers }),
  listen<T>(event: string, listener: (payload: T) => void) {
    const stop = listen<T>(EVENT_PREFIX + event, (e) => listener(e.payload));
    return () => void stop.then((unlisten) => unlisten());
  },
});

const webView2 = () => (window as { chrome?: { webview?: WebView2Bridge } }).chrome?.webview;

/** Opens a dropped database file where it is: the app learns its path from WebView2. */
async function openDropped(file: File): Promise<DbInfo> {
  const bridge = webView2();
  if (!bridge?.postMessageWithAdditionalObjects) throw new Error("Use “Open a file…” instead");
  let answer!: (dropped: DroppedDatabase) => void;
  const answered = new Promise<DroppedDatabase>((resolve) => (answer = resolve));
  const stop = await once<DroppedDatabase>(DROP_EVENT, (event) => answer(event.payload));
  try {
    bridge.postMessageWithAdditionalObjects(DROP_MESSAGE, [file]);
  } catch {
    // WebView2 only passes files that are on the disk, not ones dragged out of another app.
    stop();
    throw new Error(`${file.name} isn't a file on this computer. Save it first, then open it.`);
  }
  const { info, error } = await answered;
  if (!info) throw new Error(error ?? "The dropped file couldn't be opened");
  return info;
}

export const desktopBackend: Backend = {
  ...native,
  async saveFile(fileName, bytes) {
    const path = await invoke<string | null>("save_export", bytes, {
      headers: { [NAME_HEADER]: encodeURIComponent(fileName) },
    });
    return path ? { path } : null;
  },
  files: {
    pick: () => invoke("open_database_file"),
    // Only WebView2 (Windows) can say where a dropped file is.
    openDropped: webView2()?.postMessageWithAdditionalObjects ? openDropped : undefined,
    hint: (name) => `To edit ${name} itself, open it with "Open a file…"`,
  },
  agents: {
    ...native.agents,
    who: "Assistant",
    what: "What assistants did over MCP",
    description: "What assistants did over MCP. Kept on this computer.",
  },
  mcp: {
    status: () => invoke("mcp_status"),
    setEnabled: (enabled) => invoke("set_mcp_enabled", { enabled }),
    setAllowChanges: (allowed) => invoke("set_mcp_allow_changes", { allowed }),
    setHistoryDays: (days) => invoke("set_mcp_history_days", { days }),
    install: (client) => invoke("install_mcp", { client }),
  },
  exportFolder: {
    settings: () => invoke("export_settings"),
    setAsk: (ask) => invoke("set_export_ask", { ask }),
    choose: () => invoke("choose_export_folder"),
  },
};
