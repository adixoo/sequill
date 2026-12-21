//! Running the web server in the background: `start` launches `sequill-cli serve` detached,
//! `stop` ends it, `status` reports it. A running server writes a runtime file in the data
//! folder (its pid and port); `status` trusts only the server's own health answer, so a file
//! left behind by a crash reads as "not running" and is removed.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

/// The port the server uses unless told otherwise.
pub const DEFAULT_PORT: u16 = 7380;
const RUNTIME_FILE: &str = "cli-server.json";
const LOG_FILE: &str = "cli-server.log";
const HEALTH_TIMEOUT: Duration = Duration::from_millis(1500);
const START_TIMEOUT: Duration = Duration::from_secs(15);
const STOP_TIMEOUT: Duration = Duration::from_secs(5);
const POLL: Duration = Duration::from_millis(100);

/// What a running server writes about itself.
#[derive(Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Runtime {
    pub pid: u32,
    pub port: u16,
    pub version: String,
    pub started_at: i64,
}

fn runtime_path(dir: &Path) -> PathBuf {
    dir.join(RUNTIME_FILE)
}

pub fn write_runtime(dir: &Path, port: u16, started_at: i64) -> Result<(), String> {
    let runtime = Runtime {
        pid: std::process::id(),
        port,
        version: env!("CARGO_PKG_VERSION").to_owned(),
        started_at,
    };
    let text = serde_json::to_string_pretty(&runtime).expect("runtime serializes");
    fs::write(runtime_path(dir), text).map_err(|e| format!("Can't write {RUNTIME_FILE}: {e}"))
}

/// Removes the runtime file if this process wrote it (a newer server may have replaced it).
pub fn remove_runtime(dir: &Path) {
    if read_runtime(dir).is_some_and(|r| r.pid == std::process::id()) {
        let _ = fs::remove_file(runtime_path(dir));
    }
}

fn read_runtime(dir: &Path) -> Option<Runtime> {
    serde_json::from_str(&fs::read_to_string(runtime_path(dir)).ok()?).ok()
}

fn agent(timeout: Duration) -> ureq::Agent {
    ureq::Agent::config_builder()
        .timeout_global(Some(timeout))
        .build()
        .into()
}

/// The server's health answer on `port`, if a sequill-cli server answers there.
fn health(port: u16) -> Option<Value> {
    let mut response = agent(HEALTH_TIMEOUT)
        .get(format!("http://127.0.0.1:{port}/api/health"))
        .call()
        .ok()?;
    let health: Value = response.body_mut().read_json().ok()?;
    (health["name"] == "sequill-cli").then_some(health)
}

/// Whether the server is running, and if so its pid, port, URL, version, uptime, data folder,
/// open tabs and what the UI shows.
pub fn status(dir: &Path) -> Value {
    let cli = json!({ "cliVersion": env!("CARGO_PKG_VERSION"), "dataDir": dir });
    let Some(runtime) = read_runtime(dir) else {
        return merge(json!({ "running": false }), cli);
    };
    match health(runtime.port) {
        Some(health) => {
            let same = health["version"] == env!("CARGO_PKG_VERSION");
            merge(
                merge(json!({ "running": true, "versionMatches": same }), health),
                cli,
            )
        }
        None => {
            // Left behind by a server that crashed or was killed.
            let _ = fs::remove_file(runtime_path(dir));
            merge(
                json!({ "running": false, "staleRuntimeFileRemoved": true }),
                cli,
            )
        }
    }
}

fn merge(mut base: Value, extra: Value) -> Value {
    if let (Some(base), Value::Object(extra)) = (base.as_object_mut(), extra) {
        base.extend(extra);
    }
    base
}

/// Starts the server in the background and waits until it answers.
pub fn start(dir: &Path, port: u16) -> Result<Value, String> {
    let current = status(dir);
    if current["running"] == true {
        return Ok(merge(json!({ "alreadyRunning": true }), current));
    }
    fs::create_dir_all(dir)
        .map_err(|e| format!("Can't create the data folder {}: {e}", dir.display()))?;
    let log_path = dir.join(LOG_FILE);
    let log = fs::File::create(&log_path)
        .map_err(|e| format!("Can't write {}: {e}", log_path.display()))?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut command = Command::new(exe);
    command
        .args(["--data-dir"])
        .arg(dir)
        .args(["serve", "--port", &port.to_string()])
        .stdin(Stdio::null())
        .stdout(log.try_clone().map_err(|e| e.to_string())?)
        .stderr(log);
    let mut child =
        spawn_detached(&mut command).map_err(|e| format!("Can't start the server: {e}"))?;

    let started = Instant::now();
    while started.elapsed() < START_TIMEOUT {
        if let Ok(Some(exit)) = child.try_wait() {
            let log = fs::read_to_string(&log_path).unwrap_or_default();
            return Err(format!(
                "The server stopped at once ({exit}): {}",
                log.trim()
            ));
        }
        if read_runtime(dir).is_some_and(|r| r.pid == child.id()) && health(port).is_some() {
            return Ok(merge(json!({ "started": true }), status(dir)));
        }
        thread::sleep(POLL);
    }
    Err(format!(
        "The server didn't answer within {}s; see {}",
        START_TIMEOUT.as_secs(),
        log_path.display()
    ))
}

/// Starts `command` so it outlives this process and the terminal or agent shell that ran it.
#[cfg(windows)]
fn spawn_detached(command: &mut Command) -> std::io::Result<std::process::Child> {
    use std::os::windows::process::CommandExt;
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
    // Out of the caller's job, which some shells kill as a whole when they close.
    const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
    let flags = DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP;
    // Windows passes every inheritable handle to the child, including this process's own
    // stdout pipe; the server would keep it open and a caller reading `start`'s output would
    // wait for EOF until the server stops. The child gets the log file as stdout instead.
    unsafe extern "system" {
        fn GetStdHandle(which: u32) -> *mut std::ffi::c_void;
        fn SetHandleInformation(handle: *mut std::ffi::c_void, mask: u32, flags: u32) -> i32;
    }
    const HANDLE_FLAG_INHERIT: u32 = 1;
    // STD_INPUT_HANDLE, STD_OUTPUT_HANDLE, STD_ERROR_HANDLE
    for which in [-10i32, -11, -12] {
        // SAFETY: plain Win32 calls; a missing or invalid handle only makes them fail.
        unsafe { SetHandleInformation(GetStdHandle(which as u32), HANDLE_FLAG_INHERIT, 0) };
    }
    command
        .creation_flags(flags | CREATE_BREAKAWAY_FROM_JOB)
        .spawn()
        // A job that doesn't allow breaking away refuses the flag.
        .or_else(|_| command.creation_flags(flags).spawn())
}

#[cfg(unix)]
fn spawn_detached(command: &mut Command) -> std::io::Result<std::process::Child> {
    use std::os::unix::process::CommandExt;
    // Its own process group: Ctrl+C and the terminal closing don't reach it.
    command.process_group(0).spawn()
}

/// Asks the server to stop, waits for it, and kills it if it doesn't.
pub fn stop(dir: &Path) -> Result<Value, String> {
    let Some(runtime) = read_runtime(dir).filter(|r| health(r.port).is_some()) else {
        let _ = fs::remove_file(runtime_path(dir));
        return Ok(json!({ "stopped": false, "wasRunning": false }));
    };
    let asked = agent(HEALTH_TIMEOUT)
        .post(format!("http://127.0.0.1:{}/api/shutdown", runtime.port))
        .send_empty()
        .is_ok();
    let started = Instant::now();
    while started.elapsed() < STOP_TIMEOUT {
        if health(runtime.port).is_none() {
            let _ = fs::remove_file(runtime_path(dir));
            return Ok(json!({ "stopped": true, "wasRunning": true, "pid": runtime.pid }));
        }
        thread::sleep(POLL);
    }
    kill(runtime.pid)?;
    let _ = fs::remove_file(runtime_path(dir));
    Ok(
        json!({ "stopped": true, "wasRunning": true, "pid": runtime.pid, "killed": true, "answeredShutdown": asked }),
    )
}

fn kill(pid: u32) -> Result<(), String> {
    let status = if cfg!(windows) {
        Command::new("taskkill")
            .args(["/F", "/PID", &pid.to_string()])
            .stdout(Stdio::null())
            .status()
    } else {
        Command::new("kill").args(["-9", &pid.to_string()]).status()
    };
    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(s) => Err(format!(
            "The server (pid {pid}) didn't stop, and killing it failed ({s})"
        )),
        Err(e) => Err(format!(
            "The server (pid {pid}) didn't stop, and killing it failed: {e}"
        )),
    }
}

/// The running server's URL, for commands that need it (`show`, `ui`).
pub fn url(dir: &Path) -> Option<String> {
    let runtime = read_runtime(dir)?;
    health(runtime.port).map(|_| format!("http://127.0.0.1:{}", runtime.port))
}

/// Asks the open tabs to show something (a request from `ops::show_request`).
pub fn show(dir: &Path, request: &Value) -> Result<Value, String> {
    let url = url(dir).ok_or("The web server isn't running, so nothing was shown. Run `sequill-cli start`, then `sequill-cli ui` (or ask the user to open the URL).")?;
    let mut response = agent(HEALTH_TIMEOUT)
        .post(format!("{url}/api/show"))
        .send_json(request)
        .map_err(|e| format!("Can't reach the web server: {e}"))?;
    let shown: Value = response.body_mut().read_json().map_err(|e| e.to_string())?;
    if shown["shown"] != true {
        return Err(format!(
            "No browser tab has the web UI open, so nothing was shown. Run `sequill-cli ui` or ask the user to open {url}."
        ));
    }
    Ok(shown)
}

/// Opens `url` in the default browser.
pub fn open_browser(url: &str) -> Result<(), String> {
    let mut command = if cfg!(windows) {
        let mut c = Command::new("cmd");
        // The empty title keeps `start` from reading the URL as one.
        c.args(["/C", "start", ""]).arg(url);
        c
    } else if cfg!(target_os = "macos") {
        let mut c = Command::new("open");
        c.arg(url);
        c
    } else {
        let mut c = Command::new("xdg-open");
        c.arg(url);
        c
    };
    command
        .status()
        .map_err(|e| format!("Can't open a browser: {e}"))
        .map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_left_behind_runtime_file_reads_as_stopped_and_is_removed() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(status(dir.path())["running"], false);
        // Port 9 (discard) has no sequill-cli server.
        let stale = Runtime {
            pid: 1,
            port: 9,
            version: "0.0.0".into(),
            started_at: 0,
        };
        fs::write(
            runtime_path(dir.path()),
            serde_json::to_string(&stale).unwrap(),
        )
        .unwrap();
        let read = status(dir.path());
        assert_eq!(read["running"], false);
        assert_eq!(read["staleRuntimeFileRemoved"], true);
        assert!(!runtime_path(dir.path()).exists());
        assert_eq!(stop(dir.path()).unwrap()["wasRunning"], false);
    }

    #[test]
    fn only_the_server_that_wrote_the_runtime_file_removes_it() {
        let dir = tempfile::tempdir().unwrap();
        write_runtime(dir.path(), 7380, 1).unwrap();
        assert_eq!(read_runtime(dir.path()).unwrap().pid, std::process::id());
        let other = Runtime {
            pid: std::process::id() + 1,
            port: 7380,
            version: "x".into(),
            started_at: 1,
        };
        fs::write(
            runtime_path(dir.path()),
            serde_json::to_string(&other).unwrap(),
        )
        .unwrap();
        remove_runtime(dir.path());
        assert!(runtime_path(dir.path()).exists());
    }
}
