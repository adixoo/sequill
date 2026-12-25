# Contributing to SequillDB

Thanks for wanting to help. Bug reports, ideas, docs fixes and code are all welcome, whether it's a
typo or a new feature. This guide covers how to get the project running and what a change needs
before it's merged.

This repository holds the web app (the site, the editor at `/app` and the schema designer at
`/vis`), the desktop app, `sequill-cli`, the UI they share and the Rust crates. The
[README](README.md) says what is where.

## Reporting a bug

Search the [issues](https://github.com/adixoo/sequill/issues) first; if it's already there, add what
you know to it. Otherwise open a new one with:

- what you did, what you expected, and what happened instead;
- which app (web, desktop or CLI), its version, your browser if it is the web app, and your
  operating system;
- any errors from the browser's console or the terminal;
- if a particular database triggers it, a small file that shows the problem. Your databases never
  leave your browser while you use SequillDB, so make sure anything you attach holds no private data.

## Suggesting a change

For a small fix, open a pull request straight away. For anything bigger (a new feature, a change to
how something works or looks, a new dependency), open an issue first and describe what you'd like to
do, so we can agree on the approach before you spend time on it.

## Setting up

You need [Bun](https://bun.sh) 1.4.5 and Git. For the desktop app and the CLI you also need Rust
(stable) and, for the desktop app, the [Tauri prerequisites](https://tauri.app/start/prerequisites/).
The web app's end-to-end tests need the [Brave](https://brave.com) browser.

```bash
git clone https://github.com/<your-username>/sequill.git
cd sequill
bun install
bun run dev:web
```

Fork the repository first, then clone your fork. The [README](README.md#scripts) lists the scripts
and each app's README says how to run it. `bun run dev:web` starts the web app at
http://localhost:3000 (`bun install` copies the SQLite runtime into `apps/web/public/sqlite/`);
`bun run dev:desktop` and `bun run dev:cli` start the others.

The web app has no service worker in development. To try its production build (offline mode
included), run `bun run build` and then, in `apps/web`, `bun run start`, which serves it at
http://localhost:3001.

Where code goes: the web app's own code is in `apps/web/src`. The desktop and CLI UI is in
`packages/ui/src` (import it as `@sequill/ui/<path>.<ext>`); what only one app does goes in that
app's `src/backend.ts`. Rust shared by the apps goes in `crates/`.

## Making a change

1. Create a branch from `master`, named for the change: `fix/grid-paste-newlines`,
   `feat/export-markdown`.
2. Keep each pull request to one change. A refactor and a new feature go in separate pull requests.
3. Follow the code around you: the same naming, file layout and comment style.

What we look for in a change:

- **Reuse first.** Before writing a helper, component or hook, check whether one exists: `apps/web/src/lib/`,
  `apps/web/src/components/common/` and `apps/web/src/components/ui/` (for the shared UI, the
  folders in `packages/ui/src/`). Extend what's there rather than adding a near-copy.
- **Safe SQL.** Values are always bound parameters, never pasted into SQL. Table and column names go
  through `quoteIdent`. Anything that deletes or rewrites data shows its SQL first.
- **The design system.** Colours, radii, type and motion come from the tokens in
  the app's global CSS (see `DESIGN.md` in `apps/web` and `packages/ui`); no hard-coded colours. Icons
  come from the free [Hugeicons](https://hugeicons.com) set (`@hugeicons/core-free-icons`), drawn with
  `Icon` from `components/ui/icon.tsx`. Check your change in both the dark and the light theme, at
  phone width as well as on a desktop.
- **Accessible.** Real buttons and links, everything reachable by keyboard with a visible focus, alt
  text on pictures, and nothing that relies on colour alone. Animations stop for
  `prefers-reduced-motion`.
- **Light pages.** The web app's landing page ships none of the editor's code, and heavy parts of the
  editor load when first used. Keep it that way; `bun run analyze` in `apps/web` shows what ends up
  in each bundle.
- **Dependencies.** Ask in an issue before adding one. A few lines of code, or a package already in
  `package.json`, is usually the better choice.

## Tests

- **Unit tests** run with `bun run test` from the root. The web app's sit next to the code as
  `*.test.ts`, `packages/ui` keeps its in `tests/` (Vitest), and Rust tests (`bun run test:rust`)
  sit next to the Rust code. Add one for any logic you write or change.
- **End-to-end tests** run with Playwright, never in CI. The web app's are in `apps/web/e2e/` and run
  in Brave against the production build: run `bun run build` first, then `bun run test:e2e` in
  `apps/web`. If Brave isn't installed in the usual place, set `BRAVE_PATH` to its executable. The
  desktop app's are in `apps/desktop/tests/e2e/` (Windows only; build with
  `bun run desktop:build:debug` first). Add one when you change something a person can see or do.
- **Fixing a bug?** Start with a test that fails because of it, then make it pass.

## Before you open a pull request

Run these and make sure they all pass:

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run version:check
bun run build
bun run test:rust    # when you changed Rust
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
```

`bun run format` fixes formatting for you. CI runs the same checks; the Rust ones only when Rust or
the UI that desktop and CLI embed changed.

### Changesets

If your change is something a user will notice, add a changeset:

```bash
bun run changeset
```

Pick the packages it affects, **patch** for a fix and **minor** for a new feature, and write one or
two sentences for the changelog in plain words, about what changes for the person using the app (see
[apps/desktop/CHANGELOG.md](apps/desktop/CHANGELOG.md) for examples). Commit the new file in
`.changeset/` with your change.

A change in `packages/ui` bumps the apps that use it, but their changelog then only says "Updated
dependencies". If desktop or CLI users should read about it, list those packages in the changeset
too. Versions and releases are handled by the maintainer.

## Commits and pull requests

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org):
`type(scope): subject`, with an imperative subject of 72 characters or fewer and no full stop.

```text
fix(grid): keep newlines when pasting cells from a spreadsheet
feat(export): export a table as Markdown
```

Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `build`, `ci`. Add a body when the
reason for a change isn't obvious from the diff.

In the pull request, describe what changed, why, and how you tested it, and link the issue it closes.
For anything visible, add screenshots (both themes if colours changed). Point out anything you'd like
a reviewer to look at closely.

## Questions

Not sure where to start, or whether something is worth doing? Open an issue and ask.
