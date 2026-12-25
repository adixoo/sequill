//! `update`: runs the same install script people use, pointed at the folder of this binary, so
//! downloading, stopping and restarting the web server and the PATH stay in one place.

use serde_json::{Value, json};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const SCRIPTS: &str = "https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts";

/// Updates the binary at `exe` to the latest release; returns `{updated, from, to}`.
pub fn update(exe: &Path) -> Result<Value, String> {
    let dir = exe.parent().ok_or("Can't find the folder of sequill-cli")?;
    // A running program can't be overwritten (on Windows) or written to (`Text file busy`), but it
    // can be renamed; the installer then replaces an idle copy.
    let old = set_aside(exe).map_err(|e| format!("Can't update {}: {e}", exe.display()))?;
    let status = installer(dir)
        .stdin(Stdio::null())
        // stdout is for this command's JSON; the installer's progress goes to stderr.
        .stdout(std::io::stderr())
        .status();
    // Fails on Windows while this process runs; `remove_leftover` deletes it on a later run.
    let _ = std::fs::remove_file(&old);
    let status = status.map_err(|e| format!("Can't run the installer: {e}"))?;
    if !status.success() {
        return Err(format!(
            "The installer failed ({status}); see its output above"
        ));
    }
    let from = env!("CARGO_PKG_VERSION");
    let to = version(exe)?;
    Ok(json!({ "updated": to != from, "from": from, "to": to }))
}

/// Deletes the copy `update` set aside on Windows, which couldn't delete it while it ran.
pub fn remove_leftover(exe: &Path) {
    // Best effort: it is retried on every run until the old process has exited.
    let _ = std::fs::remove_file(old_path(exe));
}

fn old_path(exe: &Path) -> PathBuf {
    exe.with_extension("old")
}

/// Renames `exe` aside and puts a copy back in its place; returns the renamed file.
fn set_aside(exe: &Path) -> std::io::Result<PathBuf> {
    let old = old_path(exe);
    let _ = std::fs::remove_file(&old);
    std::fs::rename(exe, &old)?;
    if let Err(e) = std::fs::copy(&old, exe) {
        let _ = std::fs::rename(&old, exe);
        return Err(e);
    }
    Ok(old)
}

/// The install script for this platform, set to install into `dir`.
fn installer(dir: &Path) -> Command {
    let mut command = if cfg!(windows) {
        let mut c = Command::new("powershell");
        c.args([
            "-NoProfile",
            "-Command",
            // install.ps1 returns instead of exiting (it runs in the user's shell), and sets
            // $LASTEXITCODE when it fails.
            &format!(
                "irm {SCRIPTS}/install.ps1 | iex; if (-not $? -or $LASTEXITCODE) {{ exit 1 }}"
            ),
        ]);
        c
    } else {
        // Fetched first so a failed download fails here instead of running an empty script.
        let mut c = Command::new("sh");
        c.args([
            "-c",
            r#"s="$(curl -fsSL "$1")" && sh -c "$s""#,
            "sh",
            &format!("{SCRIPTS}/install.sh"),
        ]);
        c
    };
    command.env("INSTALL_DIR", dir);
    command
}

/// The version `exe --version` reports.
fn version(exe: &Path) -> Result<String, String> {
    let out = Command::new(exe)
        .arg("--version")
        .output()
        .map_err(|e| format!("Can't run {}: {e}", exe.display()))?;
    let text = String::from_utf8_lossy(&out.stdout);
    Ok(text
        .trim()
        .trim_start_matches("sequill-cli")
        .trim()
        .to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sets_the_binary_aside_and_keeps_a_copy_in_place() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("sequill-cli.exe");
        std::fs::write(&exe, "binary").unwrap();
        std::fs::write(old_path(&exe), "from the last update").unwrap();

        let old = set_aside(&exe).unwrap();
        assert_eq!(std::fs::read_to_string(&exe).unwrap(), "binary");
        assert_eq!(std::fs::read_to_string(&old).unwrap(), "binary");
        remove_leftover(&exe);
        assert!(!old.exists());
    }

    #[test]
    fn a_missing_binary_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        assert!(set_aside(&dir.path().join("sequill-cli")).is_err());
    }

    #[test]
    fn runs_this_platforms_installer_into_the_folder() {
        let command = installer(Path::new("bin"));
        let args: Vec<_> = command.get_args().map(|a| a.to_string_lossy()).collect();
        let script = if cfg!(windows) {
            "install.ps1"
        } else {
            "install.sh"
        };
        assert!(
            args.iter()
                .any(|a| a.contains(&format!("{SCRIPTS}/{script}"))),
            "{args:?}"
        );
        let env: Vec<_> = command.get_envs().collect();
        assert_eq!(
            env,
            [(
                std::ffi::OsStr::new("INSTALL_DIR"),
                Some(std::ffi::OsStr::new("bin"))
            )]
        );
    }
}
