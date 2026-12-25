# Sequill Desktop

A SQLite browser and editor for the desktop, with a built-in MCP server so AI assistants can work with
the same databases. It is a [Tauri](https://tauri.app) app on a native SQLite engine written in Rust.
Databases are real files on your computer; nothing is uploaded and everything works offline.

Part of the [Sequill monorepo](../../README.md).

## Features

- **Databases**: open `.sqlite` / `.db` files and edit them where they are (no copy is made), create
  empty ones or a sample shop, rename, delete, export the file or a SQL dump.
- **Table grid**: virtualised rows, paging, multi-column sort, global search, a filter builder
  (15 conditions, AND/OR), resizable, reorderable, hideable and pinnable columns, layouts remembered
  per table.
- **Editing**: inline cell edits, paste blocks from spreadsheets, set NULL, a row inspector, BLOB
  upload/preview/download, JSON formatting, add, duplicate and delete rows, foreign-key navigation.
- **SQL console**: SQLite highlighting and schema autocomplete, Ctrl/Cmd+Enter to run the script or
  selection, one result per statement, EXPLAIN QUERY PLAN, history and saved queries.
- **Schema**: create tables (keys, defaults, references, STRICT, WITHOUT ROWID), add, rename and drop
  columns, rename and drop tables, create and drop indexes. Every change previews its SQL.
- **Schema visualizer**: any database drawn as an ER diagram you can also design in: add tables and
  columns, drag between columns to create foreign keys, then save everything in one transaction or as a
  new database. Each edit is checked on a copy of the database's structure (no rows), and nothing
  touches the database until you review the SQL and confirm. Changes SQLite can't make in place
  rebuild the table and keep its rows. Unsaved designs are kept until you save or discard them;
  in the desktop app assistants can read and edit them over MCP (`get_schema`, `set_design`), and you
  see their edits live.
- **Schemas from other databases** (desktop app): choose PostgreSQL, MySQL / MariaDB, SQL Server,
  DuckDB or SQLite, and the import shows how to get that database's schema (`pg_dump --schema-only`,
  `mysqldump --no-data --routines --triggers`, SSMS "Generate Scripts", `EXPORT DATABASE`); paste
  it or pick the file. Its tables, keys and indexes become a new database with no rows, the saved
  schema you design on, with every column type exactly as written (`text[]`, `NVARCHAR(MAX)`,
  `ENUM('a','b')`, `STRUCT(…)`) and that database's own types offered in the type picker. Its
  enums, functions, procedures, triggers, views, sequences and types are kept too: listed in the
  outline, editable (enum values, or the SQL), and saved with the design. Sequill can't run their
  SQL, so it keeps it as written. Nothing connects to your database. Export a design as `CREATE`
  statements for PostgreSQL, MySQL, SQL Server, DuckDB or SQLite: to the database it came from,
  enums, functions, triggers and views come back as written; for another, they are listed.
- **Import / export**: CSV, TSV and JSON import with type detection and column mapping; export tables,
  filtered views, selections or query results as CSV, JSON or SQL INSERTs.
- **MCP server**: AI assistants can read, show and (when allowed) change the databases; see
  [MCP server](#mcp-server).

## Getting started

Needs [Bun](https://bun.sh), Rust (stable) and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/). From the repository root:

```bash
bun install
bun run dev:desktop
```

That opens the app with hot reload. `bun run --filter @sequill/desktop desktop:build` makes a release
build and installers in `target/release/bundle` (the `target` folder at the repository root).

The React UI is in [packages/ui](../../packages/ui), imported as `@sequill/ui/<path>.<ext>`. This
app only gives it a backend (`src/backend.ts`, see `packages/ui/src/types/lib/backend.ts`) that
calls the Rust engine through Tauri commands. Checks, tests and the contribution workflow are in the
[root README](../../README.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Scripts

Run these from `apps/desktop` (or with `bun run --filter @sequill/desktop <script>`):

| Script                        | What it does                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `bun run dev`                 | The Vite dev server `desktop:dev` starts; not useful alone, there is no backend. |
| `bun run desktop:dev`         | Desktop app with hot reload.                                                     |
| `bun run desktop:build`       | Release build and installers in `target/release/bundle`.                         |
| `bun run desktop:build:debug` | Debug build of the app, for desktop end-to-end tests.                            |
| `bun run test:e2e`            | Playwright on the real desktop app (run `desktop:build:debug` first; Windows).   |

The UI's unit and integration tests are in `packages/ui` (`bun run test` there). Rust tests stay next
to the Rust code (`bun run test:rust` at the root).

End-to-end tests (`tests/e2e/`) start `target/debug/sequill.exe` with WebView2's DevTools port open
and attach Playwright to it (no WebDriver), on a fresh data folder (`SEQUILL_DATA_DIR`) and
WebView2 profile, so your own databases and settings are never touched. WebView2 makes them Windows
only. CI does not run them.

## Releasing

Releases are cut from the repository's **Release** workflow; see the
[root README](../../README.md#releases). This app's version is `apps/desktop/package.json`
(shared with `Cargo.toml`'s `[workspace.package]`), and each release is tagged `desktop-v<version>`
with the notes from [CHANGELOG.md](CHANGELOG.md).

## Layout

```
src/              entry point and the backend that gives the shared UI its Tauri commands
src-tauri/        the desktop app: Tauri commands and the outside-change watcher
tests/e2e/        end-to-end tests of the compiled app
```

Rust crates it uses are in [crates](../../crates): `sequill-core` (the native engine: sessions,
schema, filters, DDL, dump, database catalog), `sequill-api` (the commands the UI calls) and
`sequill-mcp` (the MCP server and its tools).

The UI reaches SQLite only through `getSqlite()`, which calls the Rust engine through Tauri
commands. Values are always bound parameters, names are quoted, and destructive actions show their
SQL first.

A file you open with **Open a file…** is edited where it is: Sequill remembers its path and never
copies it, and removing it from the list leaves the file alone. A database file dropped on the window
can't be edited in place (the drop gives no path), so the app points you to **Open a file…**.
Databases you create, the sample and designs saved as a new database live in the app's data folder
(`%APPDATA%\sequill` on Windows, `~/Library/Application Support/sequill` on macOS,
`~/.local/share/sequill` on Linux; the `com.adibitz.sequill` folder of earlier versions is renamed to
it on first launch). The app checks once a second whether another
process (such as an assistant over MCP) changed the open database or the list, and refreshes what's on
screen.

## MCP server

MCP lets AI assistants (Claude, Cursor, VS Code Copilot and others) use your Sequill databases. Click
**MCP** in the editor's top bar (next to **Jump to…**) for a three-step guide:

1. **Choose what assistants may do.** _Let assistants use Sequill_ turns access on; _Allow changes_
   also lets them edit. Both are **off** until you turn them on, and the server checks them on every
   call, so a change takes effect at once, even mid-conversation, without setting anything up again.
2. **Add Sequill to your assistant.** Pick it from the list. For Claude, click **Download plugin**
   and upload `sequill-plugin.zip` in the Claude app (Customize → Plugins); it holds Sequill's MCP
   server. For Cursor, VS Code, Codex, Gemini CLI, Windsurf, Zed, JetBrains or another client, copy
   the command or settings shown.
3. **Try it.** Ask the assistant to list your Sequill databases.

While Sequill is open, the app runs every tool on the databases it has: `sequill mcp` (what the
assistant starts) passes each call on to it over a local pipe (a named pipe on Windows, a socket in
the data folder elsewhere), so an assistant sees the same list and files as the window. While
Sequill is closed, or if it closes mid-conversation, `sequill mcp` runs the calls itself on the same
data folder, with the same switches and history, and the app shows the changes when it opens; the
next call after that goes to the app again. Only `show_in_app` needs the window. The exception is an
assistant that Windows runs in an app package with its own copy of `%APPDATA%`, such as Claude
Desktop from the Microsoft Store: its calls must go through the app, so while Sequill is closed each
one answers that it isn't open, and once you open it the next call works without restarting the
assistant. A call that is running when Sequill closes says it may or may not have finished.

Everything an assistant does is listed under **History** (next to **MCP** in the top bar); the
full history opens as a panel with each call's database, SQL and result, and links to open a query
in the **Assistant** tab or show a table. A query an assistant shows you always goes to that one
tab instead of opening a new one each time. The history stays on your computer and is deleted
after a week, or after 1 day, 1 month, 3 months or never, as you choose in the panel.

Codex and Gemini CLI take one command, for example:

```bash
codex mcp add sequill -- "C:\Program Files\Sequill\sequill.exe" mcp
```

For other clients, add this to their MCP settings (the Claude plugin's `.mcp.json` holds the same):

```json
{
  "mcpServers": {
    "sequill": { "command": "C:\\Program Files\\Sequill\\sequill.exe", "args": ["mcp"] }
  }
}
```

These read and show things (while access is on):

| Tool          | What it does                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `app_info`    | The app's version, whether it's open, the page it shows (editor or schema) and its database, and every database.                    |
| `query`       | One read-only statement with `?` parameters (200 rows by default, 5000 at most); the schema too, via `sqlite_schema` and `PRAGMA`s. |
| `get_schema`  | For the schema designer: the schema with its SQL and the unsaved design, with its version.                                          |
| `show_in_app` | Switches the window to the editor or the schema page, or opens a table (with filters, search and sort) or a query tab.              |

These change things, so they also need **Allow changes**; until then they're refused with a message
asking the user to turn it on:

| Tool                                                    | What it does                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `execute`                                               | Any SQL script, as one transaction (all or nothing). SQLite reports what each statement would do (add, change or delete rows, create, alter or drop…), and every change is checked against the switches first. ATTACH, DETACH, BEGIN/COMMIT and `PRAGMA writable_schema` are never allowed. Reading statements work without **Allow changes**. |
| `create_database`, `rename_database`, `delete_database` | Databases in Sequill.                                                                                                                                                                                                                                                                                                                          |
| `set_design`                                            | Replaces the schema designer's unsaved design (refused if it changed since `get_schema`). The user reviews it and saves it to the database.                                                                                                                                                                                                    |

Reads always run on a read-only connection. `--allow-writes`, which older versions needed, is still
accepted and does nothing. ATTACH is turned off, so a call can only reach the databases in Sequill's list, including files you
opened in place. Deleting a database the app has open is refused until the app switches to another
one; for a file you opened, `delete_database` only removes it from the list and the file stays.
`--data-dir <path>` points `sequill mcp` at the app serving another data folder. A database is named by its id or name.

## Limitations

- Grid paging uses `LIMIT/OFFSET`, which slows down deep into very large tables.

## Contributing

Bug reports, ideas and pull requests are welcome; see [CONTRIBUTING.md](../../CONTRIBUTING.md). For
a bug, say that it is the desktop app and include your operating system and the Sequill version.
Found a security problem? Please don't open a public issue; see the
[security policy](../../.github/SECURITY.md).
