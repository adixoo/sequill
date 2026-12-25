# sequill-cli

Sequill's SQLite browser and editor as one command-line program: a **web UI** for people and
a **JSON CLI** for AI agents. It works on the same databases as the
[Sequill desktop app](../desktop) (same data folder, same engine),
so the two can be used side by side.

```sh
sequill-cli start          # web server in the background, until `sequill-cli stop`
sequill-cli ui             # open it in the browser
sequill-cli status         # running? pid, port, URL, version, uptime, open tabs
sequill-cli db list
sequill-cli query Shop "SELECT * FROM customer WHERE city = ?" -p Delhi
sequill-cli exec Shop "UPDATE stock SET n = n - 1 WHERE id = 3"
sequill-cli show Shop --table customer
sequill-cli info           # version, what it is, and every command with its options
sequill-cli guide          # the full manual for agents
```

## Install

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.ps1 | iex
```

macOS / Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.sh | sh
```

Or download an archive from the [latest release](https://github.com/adixoo/sequill/releases/latest). Each binary has the web UI built in.
To update, run `sequill-cli update` (or the install command again): it stops a running web
server first and starts it again on the new version.

## For AI agents

Every command prints one JSON value on stdout; errors are `{"error": "..."}` on stderr with exit
code 1. Data commands open the database files directly, so they work whether the web server runs
or not, and an open web UI refreshes within a second of a change. Every data command is recorded
in the history the web UI shows (**History**), shared with the desktop app's MCP history.

- `sequill-cli guide` prints the manual: [skills/sequill-cli/SKILL.md](skills/sequill-cli/SKILL.md).
- `sequill-cli install-skill` installs it as a Claude Code skill (`~/.claude/skills`).
  `--agent codex|gemini|cursor|agents|claude` picks another agent's skills folder, `--agent all`
  every agent whose home folder exists, and `--dir <skills folder>` any other folder.

There is no permission switch: whoever can run `sequill-cli` can read and change every database.

## Commands

| Group     | Commands                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Server    | `version`, `info`, `status`, `start [--port]`, `stop`, `restart`, `serve` (foreground), `ui`, `update`  |
| Databases | `db list`, `db create [--dialect] [--seed]`, `db rename`, `db delete`, `db export --out`, `open <path>` |
| Data      | `query`, `exec [--file]`, `schema`, `dump`, `import --file`, `export --sql`                             |
| Schemas   | `design set`, `schema-import`, `schema-export --target`                                                 |
| UI        | `show [--table] [--sql] [--view schema] [--filter] [--sort] [--search]`, `activity [--clear]`           |
| Agents    | `guide`, `install-skill [--agent] [--dir]`                                                              |

`sequill-cli <command> --help` lists every option. Global options: `--data-dir <path>` (default:
the desktop app's data folder, or `$SEQUILL_DATA_DIR`) and `--pretty`.

## The web server

`start` runs `sequill-cli serve` detached and waits until it answers; it writes
`cli-server.json` (pid, port) and logs to `cli-server.log` in the data folder. `status` asks the
server itself, so a file left by a crash reads as "not running" and is cleaned up. The default
port is 7380.

It listens on 127.0.0.1 only, with no login. Requests whose `Host` or `Origin` isn't the server
itself are refused, so websites open in your browser can't call the API.

Differences from the desktop app, which a browser can't do: files are opened where they are with
`sequill-cli open <path>` (a browser can't tell the server a file's path), and exports download
through the browser.

## Development

Needs [Bun](https://bun.sh) and Rust (stable). From the repository root:

```sh
bun install
bun run --filter @sequill/cli build    # the web UI, into apps/cli/dist (embedded by release builds)
cargo run -p sequill-cli -- start
bun run dev:cli                        # UI with hot reload on :5173, API proxied to :7380
```

Debug builds read the UI from `dist/` at run time; release builds embed it.

| Check          | Command (repository root)                                                          |
| -------------- | ---------------------------------------------------------------------------------- |
| TypeScript     | `bun run typecheck`                                                                |
| Lint / format  | `bun run lint`, `bun run format:check`                                             |
| Frontend tests | `bun run test`                                                                     |
| Rust tests     | `cargo test --workspace`                                                           |
| Rust lint      | `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --all --check` |

### Layout

```
crates/sequill-cli/src/
  main.rs     the command line (clap) and JSON output
  ops.rs      data commands over the data folder (query, exec, schema, import, show…)
  server.rs   web server: UI, /api/call/<command>, Server-Sent Events, origin check
  daemon.rs   start / stop / status of the background server
src/          entry point and backend.ts, which gives the shared UI (packages/ui) its client of the server
skills/       the agent manual (`guide`, `install-skill`)
```

The engine is `sequill-core` in the repository's [crates](../../crates), the same one the desktop
app uses: both apps share the data folder. The UI is [packages/ui](../../packages/ui), imported as
`@sequill/ui/<path>.<ext>`; see `packages/ui/src/types/lib/backend.ts` for what this app provides.

### Releasing

The version is `apps/cli/package.json`; Changesets bumps it and `bun run version-packages` copies it
into `crates/sequill-cli/Cargo.toml`. When the version PR is merged, the **Release** workflow builds
Windows x64, macOS (Apple Silicon and Intel) and Linux x64 binaries with the UI built in and
publishes them as the GitHub release `cli-v<version>`, the repository's "latest" one (the install
scripts download from `releases/latest`). See the [root README](../../README.md#releases).
