# Working on sequill-cli

- **Using** sequill-cli (querying or changing databases): read
  [skills/sequill-cli/SKILL.md](skills/sequill-cli/SKILL.md), or run `sequill-cli guide`.
- **Changing** it: see the README's Development section for layout and checks.

Rules for changes:

- Every command prints one JSON value on stdout and errors as `{"error": …}` on stderr (exit 1).
  Keep output shapes stable: agents parse them. Document any new command or field in SKILL.md.
- Data commands go in `ops.rs` as plain functions over the data folder (steps the MCP tools share are in `crates/sequill-ops`), with a test there, and
  are recorded in the activity history (`recorded` in `main.rs`).
- The web API (`server.rs` `run`) keeps the desktop app's Tauri command names and arguments, and calls the commands' shared logic in `crates/sequill-api`, so
  the React code stays shared with sequill-desktop. `packages/ui/src/lib/native-backend.ts` is its client.
- The data folder is shared with the desktop app. Don't add catalog tables or settings here;
  state that only the CLI needs lives in memory or in `cli-server.*` files.
- Before finishing, from the repository root: `bun run typecheck`, `bun run lint`,
  `bun run format:check`, `bun run test`, `cargo fmt --all --check`,
  `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`.
- The UI is `packages/ui`, shared with the desktop app: change it there, not in `apps/cli/src`.
