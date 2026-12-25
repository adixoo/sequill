/**
 * sequill-cli's backend: its web server (`crates/sequill-cli/src/server.rs`), with one
 * `POST /api/call/<command>` per command and one Server-Sent Events stream for changes and
 * show requests.
 */
import { nativeBackend } from "@sequill/ui/lib/native-backend.ts";
import type { Backend } from "@sequill/ui/types/lib/backend.ts";

/** The command that opens a file where it is: browsers can't tell the server a file's path. */
const OPEN_FILE_COMMAND = "sequill-cli open <path>";

/** Sends a command; a failure becomes an Error with the server's text. */
async function call(command: string, headers: Record<string, string>, body: BodyInit) {
  const response = await fetch(`/api/call/${command}`, { method: "POST", headers, body });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(answer?.error ?? `${command} failed (${response.status})`);
  }
  return response;
}

const callJson = (command: string, args: Record<string, unknown> = {}) =>
  call(command, { "content-type": "application/json" }, JSON.stringify(args));

let events: EventSource | null = null;

const native = nativeBackend({
  invoke: async (command, args) => (await callJson(command, args)).json(),
  invokeBytes: async (command, args) =>
    new Uint8Array(await (await callJson(command, args)).arrayBuffer()),
  send: async (command, bytes, headers) => (await call(command, headers, bytes as BodyInit)).json(),
  // Event names match `EXTERNAL_CHANGE_EVENT` and `SHOW_EVENT` in `server.rs`.
  listen<T>(name: string, listener: (payload: T) => void) {
    events ??= new EventSource("/api/events");
    const handle = (event: MessageEvent<string>) => listener(JSON.parse(event.data) as T);
    events.addEventListener(name, handle);
    return () => events?.removeEventListener(name, handle);
  },
});

export const cliBackend: Backend = {
  ...native,
  /** Downloads through the browser, which doesn't say where the file goes. */
  async saveFile(fileName, bytes) {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
    const link = Object.assign(document.createElement("a"), { href: url, download: fileName });
    link.click();
    // The browser has started the download by the next task.
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return {};
  },
  files: {
    command: OPEN_FILE_COMMAND,
    hint: (name) => `To edit ${name} where it is, run \`${OPEN_FILE_COMMAND}\` in a terminal`,
  },
  agents: {
    ...native.agents,
    who: "Agent",
    what: "What agents did through sequill-cli",
    description:
      "What agents did through sequill-cli, or over MCP in the desktop app. Kept on this computer.",
  },
};
