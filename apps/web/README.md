# SequillDB

**Try it at [sequilldb.app](https://sequilldb.app/)**, no install or account needed.

[![SequillDB's landing page: the editor open on the sample shop's products table](docs/screenshot.webp)](https://sequilldb.app/)

SequillDB is a SQLite browser and editor that runs in your browser. Your database never leaves your
device: nothing is uploaded, and it keeps working offline.

## What you can do

- **Open or create a database.** Drop in a `.sqlite` or `.db` file, start an empty one, or try the
  sample shop. Your databases are still there next time.
- **Browse and edit like a spreadsheet.** Sort, search and filter rows, edit cells in place, paste
  from Excel or Sheets, and follow foreign keys between tables.
- **Write SQL.** A console with autocomplete, saved queries and history.
- **Design your schema.** See your tables as a diagram, add tables and columns, and draw lines to make
  foreign keys. Nothing changes until you review the SQL and save.
- **Import and export.** Bring in CSV, TSV or JSON; export as CSV, JSON, SQL or the database file.
- **Install it.** Add it to your home screen or desktop as an app that works offline, in light or
  dark theme.

## How to use it

1. Open [sequilldb.app/app](https://sequilldb.app/app).
2. Drop a database file on the page, or pick **New empty** or **Try the sample**.
3. Click a table in the sidebar to browse it. Double-click a cell to edit it.
4. Open the SQL console to run queries (Ctrl/Cmd+Enter runs them).
5. Switch to **Schema** to see the diagram and design tables.
6. Press Ctrl/Cmd+K any time to find a table or action.

Databases live in this browser's storage, so clearing site data deletes them. Download a copy of
anything important.

## Desktop app

[SequillDB Desktop](../desktop) is the same editor for Windows, macOS and
Linux ([download](https://sequilldb.app/download)). It edits files right where they sit on your
disk, handles databases too big for a browser, and has an MCP server so AI assistants like Claude,
Cursor and VS Code can query your databases (and change them, if you allow it).

## CLI

[sequill-cli](../cli) is SequillDB as one command: a web UI you open in
your browser, plus JSON commands that AI agents can run. It shares databases with the desktop app.

```sh
sequill-cli start      # run the web UI in the background
sequill-cli ui         # open it in your browser
sequill-cli query Shop "SELECT * FROM customer WHERE city = ?" -p Delhi
sequill-cli guide      # the full manual for agents
```

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui · SQLite WASM · CodeMirror · React Flow · Zustand

## Development

From the repository root, `bun install` then `bun run dev:web` (http://localhost:3000). The scripts
below run in this folder, or with `bun run --filter @sequill/web <script>`.

| Script             | What it does                                                         |
| ------------------ | -------------------------------------------------------------------- |
| `bun run dev`      | Dev server (no service worker).                                      |
| `bun run build`    | Static export into `out/`, plus the service worker.                  |
| `bun run start`    | Serves `out/` at http://localhost:3001, to try the production build. |
| `bun run analyze`  | Bundle sizes.                                                        |
| `bun run test`     | Unit tests (`bun test`).                                             |
| `bun run test:e2e` | Playwright in Brave against `out/` (`build` first; not run in CI).   |
| `bun run icons`    | Regenerates the icons.                                               |

```
src/app/         pages (landing, /app editor, /vis schema designer, /download)
src/components/  landing/, app/ and vis/ screens, common/ and ui/ shared pieces
src/lib/         SQLite worker client, storage, constants, release lookup
e2e/             Playwright tests
```

The editor and the schema designer are [packages/ui](../../packages/ui), shared with the desktop app
and the CLI; `src/lib/backend.ts` runs them on SQLite in the browser. The other pages live here. Colours,
type and motion are in [DESIGN.md](DESIGN.md).

### Deploying

Vercel, with **Root Directory** `apps/web` ([vercel.json](vercel.json) holds the build settings).
The download page reads the newest `desktop-v` release from the GitHub API when the site is built
(`GITHUB_TOKEN` in the build environment raises the rate limit), so rebuild the site after a desktop
release.

## Contributing

Bug reports, ideas and code are welcome. Open an [issue](https://github.com/adixoo/sequill/issues),
and see [CONTRIBUTING.md](../../CONTRIBUTING.md) to set up the project and send a pull request.
