/**
 * Keeps each app's Rust crates on the version in its package.json, which Changesets bumps.
 * Pure text edits on Cargo.toml and Cargo.lock; scripts/sync-cargo-version.ts does the file I/O.
 */

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const VERSION_LINE = /^(version\s*=\s*")[^"]*(")/;

/** Throws unless `version` is a full semver version (what Cargo accepts). */
export function assertSemver(version: string): void {
  if (!SEMVER.test(version)) throw new Error(`"${version}" is not a semver version`);
}

/** Index of the `version = "…"` line inside the `[table]` table, or -1. */
function versionLine(lines: string[], table: string): number {
  const start = lines.findIndex((line) => line.trim() === `[${table}]`);
  if (start === -1) return -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].trimStart().startsWith("[")) return -1;
    if (VERSION_LINE.test(lines[i])) return i;
  }
  return -1;
}

/** The version in Cargo.toml's `[workspace.package]` table. */
export function readWorkspaceVersion(cargoToml: string): string {
  const lines = cargoToml.split("\n");
  const index = versionLine(lines, "workspace.package");
  if (index === -1) throw new Error("Cargo.toml has no version in [workspace.package]");
  return lines[index].match(/"([^"]*)"/)![1];
}

/** Cargo.toml with `[workspace.package]`'s version set to `version`. */
export function setWorkspaceVersion(cargoToml: string, version: string): string {
  assertSemver(version);
  const lines = cargoToml.split("\n");
  const index = versionLine(lines, "workspace.package");
  if (index === -1) throw new Error("Cargo.toml has no version in [workspace.package]");
  lines[index] = lines[index].replace(VERSION_LINE, `$1${version}$2`);
  return lines.join("\n");
}

/** Cargo.toml with the `[package]` version set to `version`, for a crate with its own version. */
export function setPackageVersion(cargoToml: string, version: string): string {
  assertSemver(version);
  const lines = cargoToml.split("\n");
  const index = versionLine(lines, "package");
  if (index === -1) throw new Error("Cargo.toml has no version in [package]");
  lines[index] = lines[index].replace(VERSION_LINE, `$1${version}$2`);
  return lines.join("\n");
}

/** The crate's name if its manifest takes the workspace version (`version.workspace = true`), else null. */
export function inheritingCrateName(cargoToml: string): string | null {
  if (!/^version\.workspace\s*=\s*true\s*$/m.test(cargoToml)) return null;
  return /^name\s*=\s*"([^"]*)"/m.exec(cargoToml)?.[1] ?? null;
}

/** Cargo.lock with the named workspace crates at `version`; every other entry is left alone. */
export function setLockVersions(cargoLock: string, names: string[], version: string): string {
  assertSemver(version);
  const missing = new Set(names);
  const blocks = cargoLock.split("\n\n").map((block) => {
    const name = /^name = "([^"]*)"$/m.exec(block)?.[1];
    if (!block.startsWith("[[package]]") || !name || !missing.delete(name)) return block;
    return block.replace(/^version = "[^"]*"$/m, `version = "${version}"`);
  });
  if (missing.size > 0) throw new Error(`Cargo.lock has no crate ${[...missing].join(", ")}`);
  return blocks.join("\n\n");
}
