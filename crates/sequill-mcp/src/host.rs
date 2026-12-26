//! The app's side of MCP: each `sequill mcp` that connects (one per assistant session) gets
//! its own `SequillServer`, which runs the tools on the app's data folder.

use crate::pipe::{self, Listener};
use crate::server::SequillServer;
use rmcp::ServiceExt;
use std::path::PathBuf;
use std::time::Duration;
use tokio::task::JoinSet;

/// How long to wait before trying again to listen or to accept an assistant.
const RETRY_WAIT: Duration = Duration::from_secs(1);

/// Serves assistants until the app quits. While another window of the app serves `data_dir`,
/// waits for it to close, then takes over.
pub async fn serve(data_dir: PathBuf) {
    let mut waiting = false;
    let listener = loop {
        match Listener::bind(&data_dir) {
            Ok(listener) => break listener,
            Err(error) if !waiting => {
                waiting = true;
                eprintln!("sequill: can't take assistants over MCP yet, still trying: {error}");
            }
            Err(_) => {}
        }
        tokio::time::sleep(RETRY_WAIT).await;
    };
    serve_on(listener, data_dir).await;
}

/// `serve` on a listener that is already bound. Stopping it ends every session too.
pub async fn serve_on(mut listener: Listener, data_dir: PathBuf) {
    let mut sessions = JoinSet::new();
    loop {
        // One failed connection must not end the server: assistants have no other way in.
        match listener.accept().await {
            Ok(stream) => {
                sessions.spawn(session(stream, data_dir.clone()));
            }
            Err(error) => {
                eprintln!("sequill mcp: an assistant could not connect: {error}");
                tokio::time::sleep(RETRY_WAIT).await;
            }
        }
        while sessions.try_join_next().is_some() {}
    }
}

async fn session(stream: pipe::Stream, data_dir: PathBuf) {
    match SequillServer::new(data_dir).serve(stream).await {
        Ok(service) => {
            if let Err(error) = service.waiting().await {
                eprintln!("sequill mcp: an assistant's session stopped: {error}");
            }
        }
        Err(error) => eprintln!("sequill mcp: an assistant could not connect: {error}"),
    }
}
