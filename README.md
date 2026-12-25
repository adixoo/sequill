# Sequill

A SQLite browser and editor in three forms, sharing one UI. Open a database, browse and edit it like
a spreadsheet, write SQL, design the schema, and let AI assistants work on it.

| Folder                       | What it is                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [apps/web](apps/web)         | The site, [sequilldb.app](https://sequilldb.app/): a Next.js static export with a WASM SQLite editor.                          |
| [apps/desktop](apps/desktop) | The Windows, macOS and Linux app: Vite + Tauri on a native SQLite engine, with an MCP server.                                  |
| [apps/cli](apps/cli)         | `sequill-cli`: a Rust binary with the UI built in (for people) and JSON commands (for AI agents).                              |
| [packages/ui](packages/ui)   | `@sequill/ui`, the editor and schema designer all three share. Each app gives it a backend.                                    |
| [crates](crates)             | Rust crates: `sequill-core` (engine), `sequill-api` (UI commands), `sequill-ops` (agent commands), `sequill-mcp` (MCP server). |

The web app has its own landing, download and move pages; its editor (`/app`) and schema designer
(`/vis`) are `packages/ui` on a browser backend (`apps/web/src/lib/backend.ts`).

## Setup

Needs [Bun](https://bun.sh) 1.4.5 and Git. Desktop and CLI also need Rust (stable); desktop needs the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
bun install
bun run dev:web        # http://localhost:3000
bun run dev:desktop    # the Tauri app, with hot reload
bun run dev:cli        # the UI on :5173; start the server with `bun run --filter @sequill/cli cli start`
```

## Scripts

| Script                  | What it does                                                          |
| ----------------------- | --------------------------------------------------------------------- |
| `bun run build`         | Builds every app (the Rust apps embed these builds).                  |
| `bun run typecheck`     | TypeScript, in every package.                                         |
| `bun run lint`          | ESLint, in every package.                                             |
| `bun run format`        | Prettier; `format:check` only checks.                                 |
| `bun run test`          | JavaScript tests of every package and of `scripts/`.                  |
| `bun run test:rust`     | `cargo test --workspace`.                                             |
| `bun run changeset`     | Adds a changeset (see [CONTRIBUTING.md](CONTRIBUTING.md#changesets)). |
| `bun run version:check` | Checks that Cargo versions match each app's `package.json`.           |

## Releases

[Changesets](https://github.com/changesets/changesets) versions every package. Each app's
`package.json` holds its version, and `bun run version-packages` copies it into the Rust side:
`apps/desktop` into the root `Cargo.toml` (shared by the engine and MCP crates), `apps/cli` into the
`sequill-cli` crate. A change to `packages/ui` bumps the apps that use it.

On every push to `master` the **Release** workflow either opens or updates the "Version Packages"
pull request, or, when no changesets are pending, builds and publishes each app whose tag does not
exist yet:

- desktop: tag `desktop-v<version>`, installers for Windows, macOS and Linux, notes from
  `apps/desktop/CHANGELOG.md`. Never marked "latest".
- CLI: tag `cli-v<version>`, one archive per platform. It is the repository's "latest" release, so
  the install scripts download from `releases/latest`.
- web: not released on GitHub; Vercel deploys it.

The download page of the site finds the newest `desktop-v` release through the GitHub API when the
site is built.

## Deploying the site

Vercel project settings: **Root Directory** `apps/web`. Vercel installs from the workspace root by
itself, and [apps/web/vercel.json](apps/web/vercel.json) sets the build command and output folder.
The site reads the desktop release at build time, so it must be rebuilt after one is published (the
Release workflow calls the deploy hook in the `VERCEL_DEPLOY_HOOK` secret, if set).

## More

[CONTRIBUTING.md](CONTRIBUTING.md) · [Security policy](.github/SECURITY.md)
