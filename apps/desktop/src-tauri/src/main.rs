#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{
    fs::{self, OpenOptions},
    io::Write,
    time::SystemTime,
};
use tauri::Manager;

#[tauri::command]
fn diagnostic(app: tauri::AppHandle, report: serde_json::Value) -> Result<bool, String> {
    let test = std::env::args().any(|a| a == "--smoke");
    let path = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    let entry = serde_json::json!({"unix":SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_secs(),"smoke":test,"report":report});
    let mut log = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path.join("startup.jsonl"))
        .map_err(|e| e.to_string())?;
    writeln!(log, "{}", entry).map_err(|e| e.to_string())?;
    Ok(test)
}

#[tauri::command]
fn experiment() -> String {
    std::env::args()
        .find(|a| {
            matches!(
                a.as_str(),
                "--effects"
                    | "--routes"
                    | "--stress"
                    | "--tour"
                    | "--locked"
                    | "--library"
                    | "--water"
                    | "--fleet"
                    | "--journey"
                    | "--recall"
            )
        })
        .unwrap_or_default()
        .trim_start_matches("--")
        .into()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![diagnostic, experiment])
        .run(tauri::generate_context!())
        .expect("desktop runtime");
}
