# Working in the Sequill monorepo

[README.md](README.md) says what each folder is and which scripts exist; [CONTRIBUTING.md](CONTRIBUTING.md) has the checks a change needs.

- The editor and schema designer of all three apps are in `packages/ui` (import it as `@sequill/ui/<path>.<ext>`); put UI changes there, not in `apps/*/src`. What an app can do that others can't is an optional part of its `Backend`. Only the site's own pages (landing, download, move) live in `apps/web`.
- Read the `AGENTS.md` of the app you change: `apps/web` runs a Next.js with breaking changes, `apps/cli` has rules for its JSON output.
- Versions come from Changesets. Don't edit a version in `package.json` or `Cargo.toml` by hand; `bun run version:check` fails when they drift.
- Desktop releases are tagged `desktop-v<version>` and must never be "latest" (the CLI's install scripts use `releases/latest`).
