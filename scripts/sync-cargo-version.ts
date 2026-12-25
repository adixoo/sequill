/**
 * Copies each app's package.json version (bumped by `changeset version`) into its Rust crates:
 *   apps/desktop -> Cargo.toml's [workspace.package] and the Cargo.lock entries of the crates
 *                   that inherit it (the desktop crate, sequill-core, sequill-mcp, ...);
 *   apps/cli     -> the sequill-cli crate's own version and its Cargo.lock entry.
 * Run: bun scripts/sync-cargo-version.ts          (writes the files)
 *      bun scripts/sync-cargo-version.ts --check  (exits 1 if they differ; used in CI)
 */
import { join } from "node:path";
import {
  inheritingCrateName,
  setLockVersions,
  setPackageVersion,
  setWorkspaceVersion,
} from "./cargo-version";

const root = join(import.meta.dir, "..");
const check = process.argv.includes("--check");

const read = (path: string) => Bun.file(join(root, path)).text();
const versionOf = async (app: string) =>
  ((await Bun.file(join(root, `apps/${app}/package.json`)).json()) as { version: string }).version;

const CLI_MANIFEST = "apps/cli/crates/sequill-cli/Cargo.toml";
const desktop = await versionOf("desktop");
const cli = await versionOf("cli");

// Crates that take the desktop version from [workspace.package].
const inheriting: string[] = [];
// One pattern each: Bun.Glob matches nothing when a "/" is inside braces.
for (const pattern of ["crates/*/Cargo.toml", "apps/*/src-tauri/Cargo.toml"]) {
  const found = [...new Bun.Glob(pattern).scanSync(root)];
  if (found.length === 0) throw new Error(`No crate matches ${pattern}`);
  for (const path of found) {
    const name = inheritingCrateName(await read(path));
    if (name) inheriting.push(name);
  }
}

const files = new Map<string, string>();
for (const path of ["Cargo.toml", CLI_MANIFEST, "Cargo.lock"]) files.set(path, await read(path));
const edit = (path: string, update: (text: string) => string) =>
  files.set(path, update(files.get(path)!));

edit("Cargo.toml", (t) => setWorkspaceVersion(t, desktop));
edit(CLI_MANIFEST, (t) => setPackageVersion(t, cli));
edit("Cargo.lock", (t) => setLockVersions(t, inheriting, desktop));
edit("Cargo.lock", (t) => setLockVersions(t, ["sequill-cli"], cli));

const stale: string[] = [];
for (const [path, after] of files) {
  if (after === (await read(path))) continue;
  stale.push(path);
  if (!check) await Bun.write(join(root, path), after);
}

if (check && stale.length > 0) {
  console.error(
    `${stale.join(", ")} not at the package.json versions; run bun scripts/sync-cargo-version.ts`,
  );
  process.exit(1);
}
console.log(
  stale.length === 0 || check
    ? `Rust crates are at desktop ${desktop} and cli ${cli}`
    : `Set ${stale.join(", ")} to desktop ${desktop} and cli ${cli}`,
);
