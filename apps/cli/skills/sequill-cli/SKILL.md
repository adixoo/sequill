---
name: sequill-cli
description: Read, change and design the user's SQLite databases with the sequill-cli command, and run or check Sequill's web UI. Use when the user mentions Sequill, their Sequill databases, or asks to query, change, import, export or design a SQLite database they keep in Sequill, or to start, stop or check the Sequill web server.
---

# sequill-cli

`sequill-cli` works on the user's SQLite databases: the same ones the Sequill desktop app and
the Sequill web UI show. Every command prints **one JSON value on stdout**. On failure it prints
`{"error": "..."}` on stderr and exits with code 1 (2 for a wrong command line). Commands that
produce a file's text (`dump`, `export`, `schema-export`) print the text itself, or write it to
`--out <file>` and print `{"written": ..., "bytes": ...}`.

Data commands open the database files directly, so **they work whether or not the web server
runs**. If the user has the web UI open, it refreshes within a second of a change.

A database is named by its **id or its exact name** (any case). Run `db list` first.

## Set up

So later sessions know sequill-cli without reading `guide` again:

- If your agent supports skills, run `sequill-cli install-skill --agent <you>`: `claude`,
  `codex`, `gemini`, `cursor`, `agents` (the shared `~/.agents/skills`), or `all` for every agent
  whose home folder exists. It prints `{installed: [{agent, file}], skipped: [{agent, reason}]}`.
  Run it again to update the skill. `--dir <skills folder>` installs into any other folder.
- Otherwise, add one line to the project's `AGENTS.md` (or your agent's rules file):
  "Use `sequill-cli` for SQLite databases; run `sequill-cli guide` for its commands."

## Check and run the web UI

| Command                           | What it does                                                                                                                                                                                 |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sequill-cli version`             | `{name, version, sqliteVersion, dataDir}`                                                                                                                                                    |
| `sequill-cli info`                | `{name, version, description, about, repository, sqliteVersion, dataDir, globalOptions, commands: [{name, about, usage, args: [{name, help, default?}]}]}`: every command this build accepts |
| `sequill-cli status`              | `{running: false, ...}` or `{running: true, pid, port, url, version, versionMatches, uptimeSeconds, openTabs, ui: {page, databaseId}, dataDir}`                                              |
| `sequill-cli start [--port 7380]` | Starts the server in the background; it keeps running until `stop`. Returns the status (`alreadyRunning: true` if it was).                                                                   |
| `sequill-cli stop`                | `{stopped, wasRunning}`                                                                                                                                                                      |
| `sequill-cli restart`             | Stop, then start.                                                                                                                                                                            |
| `sequill-cli ui`                  | Opens the web UI in the user's browser, starting the server if needed.                                                                                                                       |
| `sequill-cli update`              | Updates sequill-cli to the latest release and restarts a running web server. `{updated, from, to}`; `updated` is false if it was already the latest. Progress goes to stderr.                |

`openTabs` is how many browser tabs have the UI open; `ui` says which page and database the
last one shows. Run `status` before telling the user the UI is up. If `versionMatches` is false,
the running server is an older build: `restart` it.

## Databases

| Command                                 | What it does                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `db list`                               | `{databases: [{id, name, sizeBytes, updatedAt, file?}], designs: [{id, name, dialect}]}`. `file` marks a file edited where it is. `designs` are schemas of other databases (PostgreSQL, MySQL…): only `schema`, `design set`, `schema-export` and `show --view schema` work on them. |
| `db create <name> [--seed file.sql]`    | A new SQLite database, optionally running a SQL file in it.                                                                                                                                                                                                                          |
| `db create <name> --dialect postgresql` | An empty design for postgresql, mysql, mssql or duckdb.                                                                                                                                                                                                                              |
| `db rename <db> <name>`                 |                                                                                                                                                                                                                                                                                      |
| `db delete <db>`                        | Deletes a database Sequill keeps. A file opened in place only leaves the list; the file stays. **Ask the user first.**                                                                                                                                                               |
| `db export <db> --out copy.sqlite`      | A consistent copy of the file.                                                                                                                                                                                                                                                       |
| `open <path>`                           | Adds a SQLite file to the list, edited where it is (no copy).                                                                                                                                                                                                                        |

## Read

```
sequill-cli query <db> "SELECT * FROM customer WHERE city = ? AND age > ?" -p Delhi -p 30 [--max-rows 200]
```

- One read-only statement (SELECT, WITH, PRAGMA, EXPLAIN). A statement that would change
  something is refused: use `exec`.
- `-p` gives the next `?`: parsed as JSON when it can be (`5`, `"5"`, `null`), otherwise text.
- Returns `{columns, rows, changes, durationMs, truncated, database}`. `rows` is an array of
  arrays in column order. `truncated: true` means more rows exist than `--max-rows` (default 200).
- Special values: big integers `{"$bigint": "..."}`, blobs `{"$blob": "<base64>"}`.

`sequill-cli schema <db>` returns `tables`, `views` (each with `columns`, `foreignKeys`,
`indexes` and `sql`), `indexes`, `triggers` and `design: {version, draft}` (the unsaved schema
design). Read it before writing SQL against tables you haven't seen.

## Change

```
sequill-cli exec <db> "INSERT INTO customer (name) VALUES ('Zoya'); UPDATE stock SET n = n - 1 WHERE id = 3;"
sequill-cli exec <db> --file migration.sql
cat script.sql | sequill-cli exec <db> --file -
```

The whole script runs as **one transaction**: if any statement fails, nothing is changed and the
error names the statement. Don't put BEGIN/COMMIT in it. Returns
`{database, statements: [{sql, columns, rows, changes, ...}]}`.

There is no permission switch: changes are real and immediate. Confirm destructive changes
(DROP, DELETE without WHERE, `db delete`) with the user before running them.

## Import and export

| Command                                                            | What it does                                                                                                                                                                                    |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `import <db> <table> --file rows.csv`                              | Adds the rows of a CSV (header row = column names, empty field = NULL) or a JSON array of objects (`.json`, or `--format json`) to an existing table, in one transaction.                       |
| `export <db> --sql "SELECT ..." [--format csv\|json] [--out file]` | Every row of a read-only query (no row limit).                                                                                                                                                  |
| `dump <db> [--out file.sql]`                                       | The whole database as SQL (schema and rows).                                                                                                                                                    |
| `schema-import <name> --file schema.sql --dialect postgresql`      | A new design from another database's schema script (`pg_dump --schema-only`, `mysqldump --no-data`…) or a SQLite file's structure. Dialects: postgresql, mysql, mssql, duckdb, sqlite, generic. |
| `schema-export <db> --target mysql [--out file.sql]`               | The schema as CREATE statements for sqlite, postgresql, mysql, mssql or duckdb.                                                                                                                 |

## Design a schema for the user to review

The web UI's schema page has a designer whose unsaved **draft** the user reviews and saves. You
can edit the draft without touching the database:

1. `sequill-cli schema <db>`: note `design.version` and `design.draft`.
2. `sequill-cli design set <db> --version <n> --draft '<json>'` (or `--draft @draft.json`).
   The draft replaces the old one, so start from the one you read. It's refused if the user (or
   anyone) changed the design since you read it: read it again and reapply.
3. `sequill-cli show <db> --view schema` so the user sees it, and ask them to review and save.

Draft shape (every key optional, unknown keys refused):

```json
{
  "tables": [{ "id": "t1", "name": "invoice", "withoutRowid": false, "strict": false, "columns": [COLUMN] }],
  "addedColumns": { "customer": [COLUMN] },
  "renamedTables": { "old_name": "new_name" },
  "droppedTables": ["old_table"],
  "columnChanges": { "customer": { "city": { "kind": "drop" }, "name": { "kind": "change", "def": COLUMN } } },
  "columnOrder": { "customer": ["o:id", "a:0", "o:name", "o:city"] },
  "colors": { "customer": "mint" },
  "objects": { "enum:mood": null }
}
```

COLUMN is `{"name", "type", "primaryKey", "autoincrement", "notNull", "unique", "defaultKind":
"none"|"null"|"text"|"number"|"expression", "defaultValue", "references": {"table", "column",
"onDelete"}}` (only `name` and `type` are required). `columnOrder` lists every column of an
existing table in its new order: `o:<current name>`, or `a:<index>` for one in `addedColumns`. Colors: peach, butter, mint, sky, lilac,
rose or `#rrggbb`. `objects` (`"kind:name"` → new definition or null) is for designs of other
databases. Existing tables and columns must be named as they are now.

## Show something to the user

Needs the server running and the UI open in a browser (`status` → `openTabs > 0`):

```
sequill-cli show <db>                                    # the editor on that database
sequill-cli show <db> --table customer --filter '{"column":"city","op":"eq","value":"Delhi"}' --sort name:desc --search asha
sequill-cli show <db> --sql "SELECT ..."                 # a new query tab, not run
sequill-cli show <db> --view schema                      # the schema diagram and designer
```

Filter ops: eq, neq, contains, not_contains, starts, ends, gt, gte, lt, lte, between (`value`,
`value2`), in (list), empty, null, not_null. `--match any` makes any filter enough.

## History

Every data command is recorded and listed in the web UI under **History**, so the user can see
what you did. `sequill-cli activity [--limit 50]` lists it; `activity --clear` forgets it.

## Global options

`--data-dir <path>` uses another data folder (default: the Sequill desktop app's, or
`$SEQUILL_DATA_DIR`). `--pretty` indents the JSON.
