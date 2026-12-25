import { describe, expect, test } from "bun:test";
import {
  assertSemver,
  inheritingCrateName,
  readWorkspaceVersion,
  setLockVersions,
  setPackageVersion,
  setWorkspaceVersion,
} from "./cargo-version";

const CARGO_TOML = `[workspace]
members = ["crates/a"]

[workspace.package]
version = "0.2.2"
edition = "2024"

[workspace.dependencies]
serde = { version = "1", features = ["derive"] }
`;

const CARGO_LOCK = `version = 4

[[package]]
name = "sequill-core"
version = "0.2.2"
dependencies = [
 "serde",
]

[[package]]
name = "serde"
version = "1.0.0"
source = "registry+https://github.com/rust-lang/crates.io-index"

[[package]]
name = "sequill-desktop"
version = "0.2.2"

[[package]]
name = "sequill-cli"
version = "1.0.3"
`;

const CLI_TOML = `[package]
name = "sequill-cli"
version = "1.0.3"
edition.workspace = true

[dependencies]
clap = { version = "4", features = ["derive"] }
`;

const CORE_TOML = `[package]
name = "sequill-core"
version.workspace = true
edition.workspace = true
`;

describe("setWorkspaceVersion", () => {
  test("changes only [workspace.package]'s version", () => {
    const next = setWorkspaceVersion(CARGO_TOML, "0.3.0");
    expect(readWorkspaceVersion(next)).toBe("0.3.0");
    expect(next).toContain('serde = { version = "1"');
    expect(next).toBe(CARGO_TOML.replace('version = "0.2.2"', 'version = "0.3.0"'));
  });

  test("keeps pre-release versions from Changesets' pre mode", () => {
    expect(readWorkspaceVersion(setWorkspaceVersion(CARGO_TOML, "1.0.0-beta.1"))).toBe(
      "1.0.0-beta.1",
    );
  });

  test("rejects a manifest without a workspace version", () => {
    const noVersion = CARGO_TOML.replace('version = "0.2.2"\n', "");
    expect(() => setWorkspaceVersion(noVersion, "0.3.0")).toThrow("no version");
    expect(() => readWorkspaceVersion('[package]\nversion = "1.0.0"\n')).toThrow("no version");
  });
});

describe("setPackageVersion", () => {
  test("changes only the [package] version", () => {
    const next = setPackageVersion(CLI_TOML, "1.1.0");
    expect(next).toBe(CLI_TOML.replace('version = "1.0.3"', 'version = "1.1.0"'));
    expect(next).toContain('clap = { version = "4"');
  });

  test("rejects a manifest whose version is inherited", () => {
    expect(() => setPackageVersion(CORE_TOML, "1.1.0")).toThrow("no version");
  });
});

describe("inheritingCrateName", () => {
  test("names a crate that takes the workspace version, and no other", () => {
    expect(inheritingCrateName(CORE_TOML)).toBe("sequill-core");
    expect(inheritingCrateName(CLI_TOML)).toBeNull();
    expect(inheritingCrateName(CARGO_TOML)).toBeNull();
  });
});

describe("setLockVersions", () => {
  test("bumps the named crates and leaves the others alone", () => {
    const next = setLockVersions(CARGO_LOCK, ["sequill-core", "sequill-desktop"], "0.3.0");
    expect(next).toContain('name = "sequill-core"\nversion = "0.3.0"');
    expect(next).toContain('name = "sequill-desktop"\nversion = "0.3.0"');
    expect(next).toContain('name = "sequill-cli"\nversion = "1.0.3"');
    expect(next).toContain('name = "serde"\nversion = "1.0.0"');
    expect(next.startsWith("version = 4\n")).toBe(true);
  });

  test("returns the same text when already at the version", () => {
    expect(setLockVersions(CARGO_LOCK, ["sequill-cli"], "1.0.3")).toBe(CARGO_LOCK);
  });

  test("rejects a crate the lockfile does not list", () => {
    expect(() => setLockVersions(CARGO_LOCK, ["sequill-nope"], "0.3.0")).toThrow("sequill-nope");
  });
});

describe("assertSemver", () => {
  test("accepts full versions and rejects partial or empty ones", () => {
    expect(() => assertSemver("1.2.3")).not.toThrow();
    expect(() => assertSemver("1.2.3-rc.1+build.5")).not.toThrow();
    for (const bad of ["", "1.2", "v1.2.3", "1.2.3 "]) {
      expect(() => assertSemver(bad)).toThrow("not a semver");
    }
  });
});
