# sqlite-browser-editor

## 0.5.3

### Patch Changes

- 4982bc2: Home page: line drawings that move with your pointer now sit beside the text of the main sections.
- 330d06b: Schema designer: saving a new table under the name a renamed table gave up no longer mixes up the two tables' colors.

## 0.5.2

### Patch Changes

- ff9537e: Primary keys, foreign keys, unique columns, indexes and triggers each have their own icon, the same in the grid, the row panel, the structure page, the sidebar and the schema designer. A composite key names its other columns. Point at one to see what it means, or open the list of icons with the question mark button.
- b8f97be: Schema designer: auto-arrange groups related tables, also by their names when there are no foreign keys, and uses the whole canvas instead of one long column. Editing a table no longer moves the others.

## 0.5.1

### Patch Changes

- b1aa61f: The database menu is shorter: both downloads are under Download, and the sample database is offered there only while you have no databases (it stays in the Jump to menu, Ctrl K).
- 26d56db: Schema designer: drag a table's columns, or use the arrow keys, to change their order. "Add column" is smaller.
- f1766f5: Schema designer: a click on the empty canvas closes the color picker and the column editor.
- fdc960d: Query page: Export is now at the bottom, next to the row count of the results it saves.
- 71d06ee: Saved queries in the sidebar can be grouped in folders: make a folder, then drag queries into it, or into the order you like. Deleting a folder keeps its queries.

## 0.5.0

### Minor Changes

- af94206: The editor and the schema designer are now the same ones as in the desktop app. New here: paste rows to import them, show a schema as saved next to your design, and new rows filled in with their column defaults. Saving a design always shows its changes first. Uploading a file into a cell and designing without a database are gone; an unsaved design without one is now in a database named "Unsaved design". Your databases, saved queries, designs and layouts stay as they were.

## 0.4.6

### Patch Changes

- e69684e: On sequilldb.app the move banner can be closed for good with its × button, as well as folded down to a pill. On the old domains it can only be folded, so the button that moves your databases stays within reach.

## 0.4.5

### Patch Changes

- 6a091fb: On sequill.adibitz.com and sequill.vercel.app, "Move my databases to sequilldb.app" in the banner copies every saved database and setting to sequilldb.app in one click, keeping their layouts and drafts. Visitors with nothing saved there, or who already moved, are sent straight to the same page on sequilldb.app.
- 2010de4: The sitemap, robots.txt and the structured data for search engines always give sequilldb.app as the site's address, matching the canonical links, even when the site is served from an old domain or Vercel's own address.

## 0.4.4

### Patch Changes

- 05ea346: The move banner gives the date the old addresses start redirecting to sequilldb.app, 1 February 2027. On sequill.adibitz.com and sequill.vercel.app it asks you to download the databases you're working on before then, since databases saved there can't be opened after it.

## 0.4.3

### Patch Changes

- 74bd71e: A banner at the bottom of every page explains the move to sequilldb.app and where databases saved on sequill.adibitz.com are. On the old addresses it says the site is moving. It folds down to a small pill and stays folded.
- 74bd71e: Sequill is now SequillDB, at sequilldb.app. The page titles, app name and texts say SequillDB, while the big lettered wordmarks on the home page still read Sequill. Every page names its sequilldb.app address as the canonical one, and search engines are given Sequill, Sequill DB and Sequill app as other names for it.

## 0.4.2

### Patch Changes

- 5099b85: The home page's first screen loads faster on phones: its picture of the editor is a smaller crop of only the part shown, the code and handwriting fonts are no longer fetched ahead of it, and the analytics script waits until the page has loaded.
- 5099b85: Headings set in DM Sans on the home and download pages use semibold instead of bold, leaving the boldest type to Bebas Neue.
- 5099b85: Deploys to Vercel always build the service worker, so the site keeps working offline even when the build command is changed in the Vercel dashboard.

## 0.4.1

### Patch Changes

- e48af6a: The small favicon in browser tabs now shows the full Sequill logo, the same as the larger icons.
- e48af6a: The site footer marks links that open another site with an arrow and tells screen readers they open in a new tab. Its "Install app" is now a highlighted button that always goes to the download page, and the link columns sit three across on wide screens.
- e48af6a: Choosing or dropping a SQLite file in the home page's "Try your own file" now opens it in the editor. A file that isn't SQLite is turned away on the home page with the reason.
- e48af6a: The home, download and not-found pages set their headings in Bebas Neue, and the closing section shows the editor beside "Open a database now" in place of a plain colour block. The pictures of the editor and the schema designer are captured again from the current app.
- e48af6a: The site has a sitemap and a robots.txt, and the home and download pages describe Sequill to search engines with structured data: the web and desktop apps, their source code on GitHub, the questions and answers, and the names people search for it by.

## 0.4.0

### Minor Changes

- 293242c: Sequill moves to the Pastel Quill design system. The dark theme is a neutral charcoal with no blue cast, with the working sheet a step darker than its frame; corners, borders and shadows are softer and thinner; and buttons, inputs and menus share one set of sizes. The schema designer uses a compact density and the editor follows the density you choose. The design is written up in DESIGN.md, with previews of the landing page, the editor and every component at `/test`.

## 0.3.4

### Patch Changes

- 86cbac2: The home page now covers the desktop app's MCP server in full: the first screen says your AI assistant can work in your databases from the desktop app, the desktop section has working copies of the app's two MCP switches that show which tools an assistant gets, it says changes need Allow changes and every call is kept in History, and a new FAQ answer explains it. The first screen's "Install app" tile reads "Desktop app and MCP", and the footer links to the section.

## 0.3.3

### Patch Changes

- e2ed547: The editor's sidebar header now reads "Sequill / Editor", like the schema designer's, and no longer shows an "Install app" button.
- 91eb0f5: The home page's first screen links to Sequill on GitHub, where you can star the project or contribute, in place of the "Try your own file" tile.
- 8a18140: With no database open, the editor offers "New empty" as the second choice, after opening a file, with "Try the sample" after it.

## 0.3.2

### Patch Changes

- ff6f017: Every icon in the app and on the site now comes from the free Hugeicons set, replacing Lucide.

## 0.3.1

### Patch Changes

- 8f642d5: The site footer links to the source code of both the web app and the desktop app on GitHub.
- 4a1e9e6: The home page now introduces the desktop app: large databases kept as real files on a native SQLite engine, and a built-in MCP server that lets AI assistants such as Claude, Cursor and VS Code work with your databases, with a link to the download page. The FAQ answer on database size mentions it too.
- d41797a: The home page moves more smoothly: FAQ answers slide open and shut instead of jumping, and the big tagline line speeds up as you scroll and turns round when you scroll back up. Both stay still for reduced motion.
- 1ebe441: An address that doesn't exist now shows a "Page not found" page in the site's own design, in your theme, with links back to the home page, the editor, the schema designer and the desktop download.

## 0.3.0

### Minor Changes

- f0b9f4d: A download page at /download for the desktop app: it offers the installer for your system, lists every Windows, macOS and Linux file of the latest release with its size, shows that release's notes, and explains installing the web app from the browser. The home page's "Install app" tile now opens it.

## 0.2.2

### Patch Changes

- The installed app and a browser tab no longer lock each other out. A window in the background lets go of your databases and takes them back when it's shown; opening the app in another window hands them over, and the window that let go offers "Use here". "Try again" on the loading error now really retries. The footer also links to more apps by adibitz.

## 0.2.1

### Patch Changes

- The "or drop a file anywhere" hint on the editor's welcome screen now has its arrow pointing up at "Open a .sqlite file", and handwritten notes no longer cut off their last letters. Touch screens no longer show the drop hint.

## 0.2.0

### Minor Changes

- b552847: First release: an offline SQLite browser and editor running SQLite WASM in the browser (OPFS storage), with a table grid, inline editing, SQL console, schema editor, CSV/JSON import and export, installable PWA, light and dark themes, and a landing page.

### Patch Changes

- Faster first load: the fonts now download only the weights the app uses (fonts preloaded on every page drop from 152 KB to 117 KB). The offline service worker is built with Serwist's Next.js integration and keeps the exported pages, chunks, fonts and the SQLite runtime cached, revisioning pages by their content so they are re-downloaded only when they change.
