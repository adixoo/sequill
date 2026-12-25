//! The web server `sequill-cli serve` runs: the React UI (embedded in the binary), the API it
//! calls (one endpoint per command of the desktop app's Tauri backend, same arguments), and a
//! Server-Sent Events stream that tells open tabs when the databases change or when an agent
//! asks to show something.
//!
//! It listens on 127.0.0.1 only, without authentication; requests whose Host or Origin isn't
//! this server are refused, so other websites in the browser can't reach the API.

use axum::body::{Body, Bytes};
use axum::extract::{Path as UrlPath, Request, State};
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::middleware::{self, Next};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use futures_util::StreamExt;
use rust_embed::RustEmbed;
use sequill_core::Store;
use sequill_core::dialects::{self, Target};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::{broadcast, watch};
use tokio_stream::wrappers::BroadcastStream;

/// The built web UI (`bun run build`). Debug builds read it from disk, so a rebuild of the UI
/// needs no Rust rebuild.
#[derive(RustEmbed)]
#[folder = "../../dist"]
#[allow_missing = true]
struct Assets;

/// Event names the UI listens for (`src/lib/sqlite/desktop.ts`).
const EXTERNAL_CHANGE_EVENT: &str = "external-change";
const SHOW_EVENT: &str = "show";
const POLL_INTERVAL: Duration = Duration::from_secs(1);
/// Header carrying an imported file's name (percent-encoded), next to its raw bytes.
const NAME_HEADER: &str = "x-sequill-name";
/// Header carrying an imported script's database, such as "postgresql".
const DIALECT_HEADER: &str = "x-sequill-dialect";

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_millis()).unwrap_or(i64::MAX))
}

struct AppState {
    store: Arc<Mutex<Store>>,
    data_dir: PathBuf,
    port: u16,
    started_at: i64,
    /// (event name, JSON data) for every open tab.
    events: broadcast::Sender<(&'static str, String)>,
    /// What the UI shows ({"page", "databaseId"}), as the last tab to report it said.
    ui: Mutex<Value>,
    shutdown: watch::Sender<bool>,
}

type Shared = Arc<AppState>;

/// Whether a request may use the server: its Host must be this server (no DNS rebinding) and
/// a browser's Origin, when sent, must be too (no other website).
pub fn allowed(host: Option<&str>, origin: Option<&str>, port: u16) -> bool {
    let hosts = [format!("127.0.0.1:{port}"), format!("localhost:{port}")];
    let host_ok = host.is_some_and(|h| hosts.iter().any(|ok| h.eq_ignore_ascii_case(ok)));
    let origin_ok = origin.is_none_or(|o| {
        hosts
            .iter()
            .any(|ok| o.eq_ignore_ascii_case(&format!("http://{ok}")))
    });
    host_ok && origin_ok
}

async fn same_origin_only(State(state): State<Shared>, request: Request, next: Next) -> Response {
    let ok = {
        let text = |name| request.headers().get(name).and_then(|v| v.to_str().ok());
        allowed(text(header::HOST), text(header::ORIGIN), state.port)
    };
    if !ok {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({ "error": "Requests from other sites are refused" })),
        )
            .into_response();
    }
    next.run(request).await
}

/// Serves until `POST /api/shutdown` or Ctrl+C. Writes the runtime file while it runs.
pub async fn serve(data_dir: PathBuf, port: u16) -> Result<(), String> {
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await.map_err(|e| {
        format!("Can't listen on port {port} ({e}). Another program may use it; pick another with --port.")
    })?;
    let store = {
        let dir = data_dir.clone();
        tokio::task::spawn_blocking(move || Store::open(&dir))
            .await
            .map_err(|e| e.to_string())?
    }
    .map_err(|e| format!("Can't open the data folder {}: {e}", data_dir.display()))?;
    let (events, _) = broadcast::channel(64);
    let (shutdown, mut stopping) = watch::channel(false);
    let state = Arc::new(AppState {
        store: Arc::new(Mutex::new(store)),
        data_dir: data_dir.clone(),
        port,
        started_at: now_ms(),
        events,
        ui: Mutex::new(Value::Null),
        shutdown,
    });
    crate::daemon::write_runtime(&data_dir, port, state.started_at)?;
    spawn_watcher(&state);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/shutdown", post(shutdown_now))
        .route("/api/show", post(show))
        .route("/api/events", get(events_stream))
        .route("/api/call/{command}", post(call))
        .fallback(get(asset))
        .layer(middleware::from_fn_with_state(
            Arc::clone(&state),
            same_origin_only,
        ))
        .with_state(Arc::clone(&state));

    eprintln!(
        "sequill-cli: serving http://127.0.0.1:{port} for {}",
        data_dir.display()
    );
    let ctrl_c = tokio::signal::ctrl_c();
    let stopped = async move {
        tokio::select! {
            _ = ctrl_c => {}
            _ = stopping.wait_for(|s| *s) => {}
        }
    };
    let ran = axum::serve(listener, app)
        .with_graceful_shutdown(stopped)
        .await;
    // Ctrl+C: tell the event streams to end too.
    let _ = state.shutdown.send(true);
    crate::daemon::remove_runtime(&data_dir);
    ran.map_err(|e| e.to_string())
}

/// Polls for changes other processes made (the CLI's data commands, the desktop app, agents)
/// and tells the open tabs, like the desktop app's watcher.
fn spawn_watcher(state: &Shared) {
    let state = Arc::clone(state);
    std::thread::spawn(move || {
        loop {
            std::thread::sleep(POLL_INTERVAL);
            if *state.shutdown.borrow() {
                return;
            }
            let changes = state
                .store
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .external_changes();
            match changes {
                Ok(changes) if changes.any() => {
                    let data = serde_json::to_string(&changes).expect("changes serialize");
                    // No open tab is fine: nobody needs telling.
                    let _ = state.events.send((EXTERNAL_CHANGE_EVENT, data));
                }
                Ok(_) => {}
                Err(error) => {
                    eprintln!("sequill-cli: could not check for outside changes: {error}")
                }
            }
        }
    });
}

async fn health(State(state): State<Shared>) -> Json<Value> {
    let ui = state
        .ui
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .clone();
    Json(json!({
        "name": "sequill-cli",
        "version": env!("CARGO_PKG_VERSION"),
        "pid": std::process::id(),
        "port": state.port,
        "url": format!("http://127.0.0.1:{}", state.port),
        "startedAt": state.started_at,
        "uptimeSeconds": (now_ms() - state.started_at) / 1000,
        "dataDir": state.data_dir,
        "openTabs": state.events.receiver_count(),
        "ui": ui,
    }))
}

async fn shutdown_now(State(state): State<Shared>) -> Json<Value> {
    let _ = state.shutdown.send(true);
    Json(json!({ "stopping": true }))
}

/// Hands a checked request (`ops::show_request`) to every open tab.
async fn show(State(state): State<Shared>, Json(request): Json<Value>) -> Json<Value> {
    let tabs = state
        .events
        .send((SHOW_EVENT, request.to_string()))
        .unwrap_or(0);
    Json(json!({ "shown": tabs > 0, "openTabs": tabs }))
}

async fn events_stream(State(state): State<Shared>) -> impl IntoResponse {
    let mut stopping = state.shutdown.subscribe();
    let stream = BroadcastStream::new(state.events.subscribe())
        .filter_map(|message| async move {
            // A tab that fell behind just misses events; the next change refreshes it.
            message.ok().map(|(name, data)| {
                Ok::<_, std::convert::Infallible>(Event::default().event(name).data(data))
            })
        })
        .take_until(async move {
            let _ = stopping.wait_for(|s| *s).await;
        });
    Sse::new(stream).keep_alive(KeepAlive::default())
}

async fn asset(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    // Unknown paths are the single-page app's own routes.
    let (file, name) = match Assets::get(path) {
        Some(file) if !path.is_empty() => (file, path),
        _ => match Assets::get("index.html") {
            Some(file) => (file, "index.html"),
            None => {
                return (StatusCode::SERVICE_UNAVAILABLE, "The web UI isn't built into this binary. Run `bun run build`, then rebuild sequill-cli.").into_response();
            }
        },
    };
    let mime = file.metadata.mimetype().to_owned();
    // Vite fingerprints everything under assets/; index.html must always be fresh.
    let cache = if name.starts_with("assets/") {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    (
        [
            (header::CONTENT_TYPE, mime),
            (header::CACHE_CONTROL, cache.to_owned()),
        ],
        Body::from(file.data.into_owned()),
    )
        .into_response()
}

/// What a command answers: JSON, or a file's raw bytes.
enum Reply {
    Json(Value),
    Bytes(Vec<u8>),
}

fn ok<T: serde::Serialize>(value: T) -> sequill_core::Result<Reply> {
    Ok(Reply::Json(
        serde_json::to_value(value).expect("results serialize"),
    ))
}

/// One argument by its camelCase name, as the UI sends it; a missing one is `null`.
fn arg<T: DeserializeOwned>(args: &Value, name: &str) -> sequill_core::Result<T> {
    serde_json::from_value(args.get(name).cloned().unwrap_or(Value::Null))
        .map_err(|e| sequill_core::Error::msg(format!("Bad argument {name}: {e}")))
}

/// A percent-encoded header's text, if it is there and not blank.
fn header_text(headers: &HeaderMap, name: &str) -> Option<String> {
    let raw = headers.get(name)?.to_str().ok()?;
    let bytes = raw.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let hex = bytes
            .get(i + 1..i + 3)
            .and_then(|h| std::str::from_utf8(h).ok())
            .and_then(|h| u8::from_str_radix(h, 16).ok());
        match (bytes[i], hex) {
            (b'%', Some(byte)) => {
                decoded.push(byte);
                i += 3;
            }
            (byte, _) => {
                decoded.push(byte);
                i += 1;
            }
        }
    }
    Some(String::from_utf8_lossy(&decoded).into_owned()).filter(|v| !v.trim().is_empty())
}

async fn call(
    State(state): State<Shared>,
    UrlPath(command): UrlPath<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let worker = Arc::clone(&state);
    let ran = tokio::task::spawn_blocking(move || {
        // One call at a time, like the desktop app's commands.
        let mut store = worker.store.lock().unwrap_or_else(PoisonError::into_inner);
        run(&mut store, &worker, &command, &headers, &body)
    })
    .await;
    match ran {
        Ok(Ok(Reply::Json(value))) => Json(value).into_response(),
        Ok(Ok(Reply::Bytes(bytes))) => {
            ([(header::CONTENT_TYPE, "application/octet-stream")], bytes).into_response()
        }
        Ok(Err(error)) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": error.to_string() })),
        )
            .into_response(),
        Err(error) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": error.to_string() })),
        )
            .into_response(),
    }
}

/// Runs one of the UI's commands; the same set, names and arguments as the desktop app's
/// `src-tauri/src/commands.rs`, minus the ones that need native dialogs or MCP.
fn run(
    s: &mut Store,
    state: &AppState,
    command: &str,
    headers: &HeaderMap,
    body: &[u8],
) -> sequill_core::Result<Reply> {
    let json_args = || -> sequill_core::Result<Value> {
        if body.is_empty() {
            Ok(json!({}))
        } else {
            serde_json::from_slice(body)
                .map_err(|e| sequill_core::Error::msg(format!("Bad request body: {e}")))
        }
    };
    let a = if command == "import_schema" {
        json!({})
    } else {
        json_args()?
    };
    let id = || arg::<String>(&a, "id");
    match command {
        "sqlite_version" => ok(sequill_core::sqlite_version()),
        "list_databases" => ok(s.list()?),
        "create_database" => ok(s.create(
            &arg::<String>(&a, "name")?,
            arg::<Option<String>>(&a, "seedSql")?.as_deref(),
        )?),
        "create_design" => {
            ok(s.create_design(&arg::<String>(&a, "name")?, &arg::<String>(&a, "dialect")?)?)
        }
        "import_schema" => {
            let name = header_text(headers, NAME_HEADER).unwrap_or_else(|| "Untitled".into());
            let dialect = header_text(headers, DIALECT_HEADER).unwrap_or_else(|| "generic".into());
            ok(s.import_schema(&name, &dialect, body)?)
        }
        "export_schema" => ok(dialects::export_schema(
            &arg::<Vec<String>>(&a, "statements")?,
            arg::<Target>(&a, "target")?,
        )?),
        "export_database" => Ok(Reply::Bytes(s.export(&id()?)?)),
        "rename_database" => ok(s.rename(&id()?, &arg::<String>(&a, "name")?)?),
        "delete_database" => ok(s.delete(&id()?)?),
        "open_database" => {
            let id = id()?;
            let schema = s.session(&id)?.schema()?;
            ok(json!({ "info": s.info(&id)?, "schema": schema }))
        }
        "schema" => ok(s.session(&id()?)?.schema()?),
        "count" => ok(s.session(&id()?)?.count(
            &arg::<String>(&a, "sql")?,
            &arg::<Vec<sequill_core::CellValue>>(&a, "params")?,
        )?),
        "query" => {
            let params =
                arg::<Option<Vec<sequill_core::CellValue>>>(&a, "params")?.unwrap_or_default();
            let result =
                s.session(&id()?)?
                    .query(&arg::<String>(&a, "sql")?, &params, arg(&a, "limit")?)?;
            if result.changes > 0 {
                s.touch()?;
            }
            ok(result)
        }
        "exec_script" => {
            let results = s
                .session(&id()?)?
                .exec_script(&arg::<String>(&a, "sql")?, arg(&a, "rowLimit")?);
            s.touch()?;
            ok(results)
        }
        "explain_script" => ok(s
            .session(&id()?)?
            .explain_script(&arg::<String>(&a, "sql")?)),
        "transaction" => {
            let changes = s
                .session(&id()?)?
                .transaction(&arg::<Vec<sequill_core::SqlStatement>>(&a, "statements")?)?;
            s.touch()?;
            ok(changes)
        }
        "preview_design" => ok(s.preview_design(
            arg::<Option<String>>(&a, "id")?.as_deref(),
            &arg::<Vec<String>>(&a, "statements")?,
        )?),
        "apply_design" => ok(s.apply_design(
            &id()?,
            &arg::<Vec<String>>(&a, "statements")?,
            arg(&a, "base")?,
        )?),
        "insert_many" => {
            let inserted = s.session(&id()?)?.insert_many(
                &arg::<String>(&a, "sql")?,
                &arg::<Vec<sequill_core::Row>>(&a, "rows")?,
            )?;
            s.touch()?;
            ok(inserted)
        }
        "dump" => ok(s.session(&id()?)?.dump()?),
        "list_saved_queries" => ok(s.saved_queries()?),
        "upsert_saved_query" => ok(s.upsert_saved_query(&arg(&a, "query")?)?),
        "delete_saved_query" => ok(s.delete_saved_query(&id()?)?),
        "list_designs" => ok(s.designs()?),
        "save_design" => ok(s.save_design(
            &arg::<String>(&a, "key")?,
            &arg::<Value>(&a, "draft")?,
            arg(&a, "version")?,
        )?),
        // Kept in memory, not in the catalog the desktop app also uses for its own window.
        "set_ui_state" => {
            let page = if arg::<String>(&a, "page")? == "schema" {
                "schema"
            } else {
                "editor"
            };
            *state.ui.lock().unwrap_or_else(PoisonError::into_inner) =
                json!({ "page": page, "databaseId": arg::<Option<String>>(&a, "databaseId")? });
            ok(())
        }
        "mcp_activity" => ok(s.mcp_activity(arg(&a, "limit")?)?),
        "clear_mcp_activity" => ok(s.clear_mcp_activity()?),
        other => Err(sequill_core::Error::msg(format!("Unknown command {other}"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_other_sites_and_rebinding() {
        assert!(
            allowed(Some("127.0.0.1:7380"), None, 7380),
            "the CLI sends no Origin"
        );
        assert!(allowed(
            Some("localhost:7380"),
            Some("http://localhost:7380"),
            7380
        ));
        assert!(allowed(
            Some("127.0.0.1:7380"),
            Some("http://127.0.0.1:7380"),
            7380
        ));
        assert!(!allowed(
            Some("127.0.0.1:7380"),
            Some("https://evil.example"),
            7380
        ));
        assert!(
            !allowed(Some("evil.example:7380"), None, 7380),
            "DNS rebinding"
        );
        assert!(!allowed(Some("127.0.0.1:9999"), None, 7380));
        assert!(!allowed(None, None, 7380));
    }

    #[test]
    fn decodes_percent_encoded_headers() {
        let mut headers = HeaderMap::new();
        headers.insert(NAME_HEADER, "My%20Shop%E2%9C%93".parse().unwrap());
        headers.insert(DIALECT_HEADER, "  ".parse().unwrap());
        assert_eq!(
            header_text(&headers, NAME_HEADER).as_deref(),
            Some("My Shop✓")
        );
        assert_eq!(header_text(&headers, DIALECT_HEADER), None);
        assert_eq!(header_text(&headers, "missing"), None);
    }
}
