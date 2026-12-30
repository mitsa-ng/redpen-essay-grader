mod bridge;

use base64::Engine as _;
use bridge::{
    start_bridge_server, BridgeState, BridgeStatus, CreateJobRequest, GradingJob,
    DEFAULT_BRIDGE_PORT,
};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenJobResponse {
    job_id: String,
    url: String,
    port: u16,
}

#[tauri::command]
fn get_bridge_status(state: State<BridgeState>) -> BridgeStatus {
    state.status()
}

fn resolve_bundled_extension_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let bundled = res_dir.join("browser-extension");
        if bundled.exists() {
            return Some(bundled);
        }
    }
    let dev_candidate = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|p| p.join("browser-extension"));
    if let Some(dir) = dev_candidate {
        if dir.exists() {
            return Some(dir);
        }
    }
    None
}

fn copy_dir_files(src: &Path, dst: &Path) -> Result<(), String> {
    std::fs::create_dir_all(dst).map_err(|e| format!("無法建立目錄 ({}): {e}", dst.display()))?;
    let entries = std::fs::read_dir(src)
        .map_err(|e| format!("無法讀取來源擴充功能目錄 ({}): {e}", src.display()))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(name) = path.file_name() {
                std::fs::copy(&path, dst.join(name))
                    .map_err(|e| format!("複製擴充功能檔案失敗: {e}"))?;
            }
        }
    }
    Ok(())
}

/// Ensures an easy-to-select extension folder exists under the user's Documents folder
/// so macOS/Windows browser file pickers can select it directly without digging into .app bundles.
fn resolve_user_visible_extension_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let bundled = resolve_bundled_extension_dir(app)
        .ok_or_else(|| "找不到 browser-extension 資源資料夾，請確認安裝套件是否完整。".to_string())?;

    if let Ok(docs) = app.path().document_dir() {
        let target = docs.join("紅筆作文批改站-擴充功能");
        if copy_dir_files(&bundled, &target).is_ok() {
            return Ok(target);
        }
    }

    Ok(bundled)
}

#[tauri::command]
fn create_and_open_job(
    app: AppHandle,
    state: State<BridgeState>,
    request: CreateJobRequest,
) -> Result<OpenJobResponse, String> {
    let job = state.create_job(request);
    let url = job.provider.build_url(&job.job_id);
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| format!("無法開啟預設瀏覽器 ({url}): {e}"))?;
    Ok(OpenJobResponse {
        job_id: job.job_id,
        url,
        port: state.port,
    })
}

#[tauri::command]
fn get_job_state(state: State<BridgeState>, job_id: String) -> Option<GradingJob> {
    state.get_job(&job_id)
}

#[tauri::command]
fn get_extension_folder_path(app: AppHandle) -> Option<String> {
    resolve_user_visible_extension_dir(&app)
        .ok()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn open_extension_folder(app: AppHandle) -> Result<String, String> {
    let dir = resolve_user_visible_extension_dir(&app)?;
    let path_str = dir.to_string_lossy().to_string();
    app.opener()
        .open_path(&path_str, None::<&str>)
        .map_err(|e| format!("無法開啟擴充功能資料夾: {e}"))?;
    Ok(path_str)
}

#[tauri::command]
fn save_base64_file(
    app: AppHandle,
    default_filename: String,
    extension: String,
    base64_data: String,
) -> Result<Option<String>, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_data.trim())
        .map_err(|e| format!("匯出資料解碼失敗: {e}"))?;

    let mut dialog = rfd::FileDialog::new()
        .set_file_name(&default_filename)
        .add_filter(extension.to_uppercase(), &[extension.as_str()]);

    if let Some(win) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&win);
    }

    let Some(target) = dialog.save_file() else {
        return Ok(None);
    };

    std::fs::write(&target, bytes).map_err(|e| format!("寫入檔案失敗: {e}"))?;
    Ok(Some(target.to_string_lossy().to_string()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_handle = app.handle().clone();
            let state = BridgeState::new(
                DEFAULT_BRIDGE_PORT,
                Some(Arc::new(move |event| {
                    let _ = app_handle.emit("bridge-job-event", &event);
                })),
            );
            app.manage(state.clone());

            tauri::async_runtime::spawn(async move {
                if let Err(err) = start_bridge_server(state).await {
                    eprintln!("[bridge] {err}");
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_bridge_status,
            create_and_open_job,
            get_job_state,
            get_extension_folder_path,
            open_extension_folder,
            save_base64_file,
        ])
        .run(tauri::generate_context!())
        .expect("啟動紅筆作文批改站失敗");
}
