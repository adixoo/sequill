# Sequill

**Try it at [sequill.adibitz.com](https://sequill.adibitz.com/)**, no install or account needed.

[![Sequill's landing page: the editor open on the sample shop's products table](docs/screenshot.webp)](https://sequill.adibitz.com/)

Sequill is a SQLite browser and editor that runs in your browser. Your database never leaves your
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

1. Open [sequill.adibitz.com/app](https://sequill.adibitz.com/app).
2. Drop a database file on the page, or pick **New empty** or **Try the sample**.
3. Click a table in the sidebar to browse it. Double-click a cell to edit it.
4. Open the SQL console to run queries (Ctrl/Cmd+Enter runs them).
5. Switch to **Schema** to see the diagram and design tables.
6. Press Ctrl/Cmd+K any time to find a table or action.

Databases live in this browser's storage, so clearing site data deletes them. Download a copy of
anything important.

## Desktop app

[Sequill Desktop](https://github.com/adixoo/sequill-desktop) is the same editor for Windows, macOS and
Linux ([download](https://sequill.adibitz.com/download)). It edits files right where they sit on your
disk, handles databases too big for a browser, and has an MCP server so AI assistants like Claude,
Cursor and VS Code can query your databases (and change them, if you allow it).

## CLI

[sequill-cli](https://github.com/adixoo/sequill-cli) is Sequill as one command: a web UI you open in
your browser, plus JSON commands that AI agents can run. It shares databases with the desktop app.

```sh
sequill-cli start      # run the web UI in the background
sequill-cli ui         # open it in your browser
sequill-cli query Shop "SELECT * FROM customer WHERE city = ?" -p Delhi
sequill-cli guide      # the full manual for agents
```

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui · SQLite WASM · CodeMirror · React Flow · Zustand

## Contributing

Bug reports, ideas and code are welcome. Open an [issue](https://github.com/adixoo/sequill/issues),
and see [CONTRIBUTING.md](CONTRIBUTING.md) to set up the project and send a pull request.
