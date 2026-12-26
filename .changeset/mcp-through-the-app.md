---
"@sequill/desktop": patch
---

Assistants now always work through the open Sequill app, the same way in every client. Close Sequill whenever you like: an assistant is told that it isn't open, nothing is changed, and its next call works once Sequill is open again, with no restart. Before, some assistants changed the databases themselves while Sequill was closed. With two Sequill windows open, the second one takes over for assistants when the first closes.

Claude now connects with an extension: **Download extension** in the MCP guide saves `sequill.mcpb`, which you install in the Claude desktop app, and it works in both chat and Code. If you added Sequill to Claude before, remove the old plugin or settings entry so it isn't listed twice.
