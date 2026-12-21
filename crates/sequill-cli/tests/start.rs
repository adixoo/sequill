//! `start` runs the server in the background, so a caller that reads its output (an agent, or
//! PowerShell's `$x = sequill-cli start`) must get EOF once `start` exits, not when the server does.

use std::io::Read;
use std::net::TcpListener;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::time::Duration;

fn cli(dir: &std::path::Path) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_sequill-cli"));
    command.arg("--data-dir").arg(dir);
    command
}

#[test]
fn start_output_ends_when_start_exits() {
    let dir = tempfile::tempdir().unwrap();
    let port = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let mut child = cli(dir.path())
        .args(["start", "--port", &port.to_string()])
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut stdout = child.stdout.take().unwrap();
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        let mut out = String::new();
        let _ = stdout.read_to_string(&mut out);
        let _ = tx.send(out);
    });
    let out = rx.recv_timeout(Duration::from_secs(30));
    child.wait().unwrap();
    // Stop the server even when the assertion below fails.
    let stopped = cli(dir.path()).arg("stop").output().unwrap();
    let out = out.expect("start's output never ended: the server holds the caller's pipe");
    assert!(out.contains("\"started\":true"), "{out}");
    assert!(String::from_utf8_lossy(&stopped.stdout).contains("\"wasRunning\":true"));
}
