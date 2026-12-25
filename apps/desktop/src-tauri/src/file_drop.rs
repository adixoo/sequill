//! Opens a database file dropped on the window where it is, as "Open a file…" does. A drop
//! gives the page a `File` with no path, so the page hands that `File` back through WebView2
//! (`chrome.webview.postMessageWithAdditionalObjects`) and WebView2 says where it is: the
//! path comes from WebView2's record of the drop, never from the page. Windows only; the
//! frontend side is `openDroppedDatabase` in `packages/ui/src/lib/native-backend.ts`.

use sequill_core::{DbInfo, Store};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use tauri::{AppHandle, Emitter, WebviewWindow};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2File, ICoreWebView2WebMessageReceivedEventArgs,
    ICoreWebView2WebMessageReceivedEventArgs2,
};
use webview2_com::{WebMessageReceivedEventHandler, take_pwstr};
use windows_core::{Interface, PWSTR};

/// The page's message asking to open the file sent with it; matches `DROP_MESSAGE` in
/// `packages/ui/src/lib/native-backend.ts`.
const DROP_MESSAGE: &str = "sequill:open-dropped";
/// The answer: the opened database or why it wasn't; matches `DROP_EVENT` there.
const DROP_EVENT: &str = "sequill://dropped";

#[derive(Clone, Serialize)]
struct Dropped {
    info: Option<DbInfo>,
    error: Option<String>,
}

/// Starts listening for dropped files on `window`.
pub fn listen(window: &WebviewWindow, app: AppHandle, store: Arc<Mutex<Store>>) {
    let added = window.with_webview(move |webview| {
        // SAFETY: WebView2 calls are made on the window's thread, where `with_webview` runs.
        if let Err(error) = unsafe { add_handler(&webview, app, store) } {
            eprintln!("sequill: dropped files can't be opened: {error}");
        }
    });
    if let Err(error) = added {
        eprintln!("sequill: dropped files can't be opened: {error}");
    }
}

unsafe fn add_handler(
    webview: &tauri::webview::PlatformWebview,
    app: AppHandle,
    store: Arc<Mutex<Store>>,
) -> windows_core::Result<()> {
    let core = unsafe { webview.controller().CoreWebView2()? };
    let handler = WebMessageReceivedEventHandler::create(Box::new(move |_, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut message = PWSTR::null();
        // Tauri's own IPC messages aren't strings; skip those and every other message.
        if unsafe { args.TryGetWebMessageAsString(&mut message) }.is_err()
            || take_pwstr(message) != DROP_MESSAGE
        {
            return Ok(());
        }
        let path = unsafe { dropped_path(&args) };
        let (app, store) = (app.clone(), Arc::clone(&store));
        tauri::async_runtime::spawn_blocking(move || {
            let opened = match path {
                Ok(Some(path)) => {
                    let mut store = store.lock().unwrap_or_else(PoisonError::into_inner);
                    store.link(&path).map_err(|e| e.to_string())
                }
                Ok(None) => Err("Drop a file from your computer".into()),
                Err(error) => Err(format!("The dropped file couldn't be read ({error})")),
            };
            let (info, error) = match opened {
                Ok(info) => (Some(info), None),
                Err(error) => (None, Some(error)),
            };
            if let Err(error) = app.emit(DROP_EVENT, Dropped { info, error }) {
                eprintln!("sequill: couldn't answer a dropped file: {error}");
            }
        });
        Ok(())
    }));
    let mut token = 0;
    unsafe { core.add_WebMessageReceived(&handler, &mut token) }
}

/// The path of the first file sent with the message; None when it came with no file.
unsafe fn dropped_path(
    args: &ICoreWebView2WebMessageReceivedEventArgs,
) -> windows_core::Result<Option<PathBuf>> {
    let objects = unsafe {
        args.cast::<ICoreWebView2WebMessageReceivedEventArgs2>()?
            .AdditionalObjects()?
    };
    let mut count = 0;
    unsafe { objects.Count(&mut count)? };
    if count == 0 {
        return Ok(None);
    }
    let file = unsafe { objects.GetValueAtIndex(0)? }.cast::<ICoreWebView2File>()?;
    let mut path = PWSTR::null();
    unsafe { file.Path(&mut path)? };
    Ok(Some(PathBuf::from(take_pwstr(path))))
}
