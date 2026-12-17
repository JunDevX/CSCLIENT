use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::builds::{self, BuildInfo, InstallMarker};
use crate::state::{lock, AppState, InstallHandle};
use crate::winutil;

const STEAMCMD_URL: &str = "https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip";
pub const APP_ID: u32 = 730;
pub const CANCELLED: &str = "__cancelled__";

#[derive(Debug, Clone, Serialize)]
pub struct InstallProgress {
    pub build_id: u32,
    pub stage: String,
    pub percent: Option<f64>,
    pub message: String,
}

pub fn emit_progress(
    app: &AppHandle,
    build_id: u32,
    stage: &str,
    percent: Option<f64>,
    message: impl Into<String>,
) {
    let _ = app.emit(
        "install-progress",
        InstallProgress {
            build_id,
            stage: stage.to_string(),
            percent,
            message: message.into(),
        },
    );
}

pub fn http_client() -> Result<reqwest::blocking::Client, String> {
    reqwest::blocking::Client::builder()
        .user_agent(format!("CounterClient/{}", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(900))
        .build()
        .map_err(|e| format!("Не удалось создать HTTP-клиент: {e}"))
}

pub fn download_file(
    client: &reqwest::blocking::Client,
    url: &str,
    dest: &Path,
    cancel: Option<&AtomicBool>,
    mut on_progress: impl FnMut(u64, Option<u64>),
) -> Result<(), String> {
    let mut resp = client
        .get(url)
        .send()
        .map_err(|e| format!("Сетевая ошибка: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Сервер вернул {}", resp.status()));
    }
    let total = resp.content_length();
    let mut file = File::create(dest).map_err(|e| format!("Не удалось создать файл: {e}"))?;
    let mut buf = [0u8; 65536];
    let mut done = 0u64;
    loop {
        if let Some(flag) = cancel {
            if flag.load(Ordering::SeqCst) {
                drop(file);
                let _ = fs::remove_file(dest);
                return Err(CANCELLED.to_string());
            }
        }
        let n = resp
            .read(&mut buf)
            .map_err(|e| format!("Ошибка загрузки: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n])
            .map_err(|e| format!("Ошибка записи: {e}"))?;
        done += n as u64;
        on_progress(done, total);
    }
    file.flush().ok();
    Ok(())
}

fn extract_zip(zip_path: &Path, dest: &Path) -> Result<(), String> {
    let file = File::open(zip_path).map_err(|e| format!("Не открывается архив: {e}"))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Повреждённый архив: {e}"))?;
    archive
        .extract(dest)
        .map_err(|e| format!("Ошибка распаковки: {e}"))
}

fn ensure_steamcmd(
    app: &AppHandle,
    tools_dir: &Path,
    build_id: u32,
    handle: &InstallHandle,
) -> Result<PathBuf, String> {
    fs::create_dir_all(tools_dir).map_err(|e| format!("Не удалось создать папку SteamCMD: {e}"))?;
    let exe = tools_dir.join("steamcmd.exe");
    if !exe.exists() {
        if handle.cancelled.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }
        emit_progress(app, build_id, "prepare", None, "Скачивание SteamCMD…");
        let zip_path = tools_dir.join("steamcmd.zip");
        let client = http_client()?;
        let mut last_percent: Option<f64> = None;
        download_file(
            &client,
            STEAMCMD_URL,
            &zip_path,
            Some(&handle.cancelled),
            |done, total| {
                if let Some(t) = total.filter(|t| *t > 0) {
                    let pct = (done as f64 / t as f64) * 100.0;
                    if last_percent.map(|p| (pct - p) >= 5.0).unwrap_or(true) {
                        last_percent = Some(pct);
                        emit_progress(
                            app,
                            build_id,
                            "prepare",
                            Some(pct),
                            format!("Скачивание SteamCMD… {:.0}%", pct),
                        );
                    }
                }
            },
        )?;
        emit_progress(app, build_id, "prepare", None, "Распаковка SteamCMD…");
        extract_zip(&zip_path, tools_dir)?;
        let _ = fs::remove_file(&zip_path);
        if !exe.exists() {
            return Err("В архиве SteamCMD не найден steamcmd.exe".to_string());
        }
    }
    if !tools_dir.join("package").exists() {
        if handle.cancelled.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }
        emit_progress(
            app,
            build_id,
            "prepare",
            None,
            "Первый запуск SteamCMD — идёт самообновление, это может занять несколько минут…",
        );
        let mut cmd = Command::new(&exe);
        cmd.current_dir(tools_dir).arg("+quit");
        winutil::hide_console(&mut cmd);
        let status = cmd
            .status()
            .map_err(|e| format!("Не удалось запустить SteamCMD: {e}"))?;
        if !status.success() {
            return Err("SteamCMD завершился с ошибкой при первом запуске".to_string());
        }
        if handle.cancelled.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }
    }
    Ok(exe)
}

fn write_runscript(tools_dir: &Path, build: &BuildInfo) -> Result<PathBuf, String> {
    let script_path = tools_dir.join(format!("cc_install_{}.txt", build.id));
    let mut script = String::new();
    script.push_str("@ShutdownOnFailedCommand 1\n");
    script.push_str("@NoPromptForPassword 0\n");
    script.push_str("@sSteamCmdForcePlatformType windows\n");
    script.push_str("login\n");
    for depot in &build.depots {
        script.push_str(&format!(
            "download_depot {} {} {}\n",
            APP_ID,
            depot.id,
            depot.manifest.trim()
        ));
    }
    script.push_str("quit\n");
    fs::write(&script_path, script)
        .map_err(|e| format!("Не удалось записать скрипт SteamCMD: {e}"))?;
    Ok(script_path)
}

fn read_progress(log_path: &Path) -> Option<f64> {
    let bytes = fs::read(log_path).ok()?;
    let text = String::from_utf8_lossy(&bytes);
    let idx = text.rfind("progress: ")?;
    let rest = &text[idx + "progress: ".len()..];
    let num: String = rest
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '.')
        .collect();
    let value: f64 = num.parse().ok()?;
    Some(value.clamp(0.0, 100.0))
}

fn read_log_hint(log_path: &Path) -> String {
    let bytes = match fs::read(log_path) {
        Ok(b) => b,
        Err(_) => return String::new(),
    };
    let text = String::from_utf8_lossy(&bytes);
    let mut last_error: Option<String> = None;
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let lower = trimmed.to_lowercase();
        if lower.contains("error") || lower.contains("fail") || lower.contains("invalid") {
            last_error = Some(trimmed.to_string());
        }
    }
    let pick = last_error.unwrap_or_default();
    if pick.chars().count() > 220 {
        pick.chars().take(220).collect::<String>() + "…"
    } else {
        pick
    }
}

fn find_depot_dir(dir: &Path, wanted: &str, depth: u32) -> Option<PathBuf> {
    if depth == 0 {
        return None;
    }
    let entries = fs::read_dir(dir).ok()?;
    let mut subdirs: Vec<PathBuf> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        if path.file_name().and_then(|n| n.to_str()) == Some(wanted) {
            return Some(path);
        }
        subdirs.push(path);
    }
    for sub in subdirs {
        if let Some(found) = find_depot_dir(&sub, wanted, depth - 1) {
            return Some(found);
        }
    }
    None
}

fn move_dir_contents(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        let ft = entry.file_type()?;
        if ft.is_dir() {
            move_dir_contents(&from, &to)?;
        } else {
            if to.exists() {
                let _ = fs::remove_file(&to);
            }
            if fs::rename(&from, &to).is_err() {
                fs::copy(&from, &to)?;
                let _ = fs::remove_file(&from);
            }
        }
    }
    Ok(())
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn start_install(app: AppHandle, build: BuildInfo) {
    let handle = Arc::new(InstallHandle::new());
    {
        let state = app.state::<AppState>();
        lock(&state.installs).insert(build.id, handle.clone());
    }
    let app2 = app.clone();
    thread::spawn(move || {
        let result = run_install(&app2, &build, &handle);
        {
            let state = app2.state::<AppState>();
            lock(&state.installs).remove(&build.id);
        }
        match result {
            Ok(()) => emit_progress(&app2, build.id, "done", Some(100.0), "Установка завершена"),
            Err(msg) if msg == CANCELLED => {
                emit_progress(&app2, build.id, "cancelled", None, "Установка отменена")
            }
            Err(msg) => emit_progress(&app2, build.id, "error", None, msg),
        }
        let _ = app2.emit(
            "build-state-changed",
            serde_json::json!({ "build_id": build.id }),
        );
    });
}

fn run_install(app: &AppHandle, build: &BuildInfo, handle: &InstallHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let tools_dir = state.tools_dir.clone();
    let builds_dir = state.builds_dir.clone();
    let target_dir = builds_dir.join(build.id.to_string());

    emit_progress(app, build.id, "prepare", None, "Подготовка SteamCMD…");
    let exe = ensure_steamcmd(app, &tools_dir, build.id, handle)?;
    if handle.cancelled.load(Ordering::SeqCst) {
        return Err(CANCELLED.to_string());
    }

    let content_root = tools_dir
        .join("steamapps")
        .join("content")
        .join(format!("app_{}", APP_ID));
    let _ = fs::remove_dir_all(&content_root);
    let log_path = tools_dir.join("logs").join("content_log.txt");
    let _ = fs::remove_file(&log_path);

    let script = write_runscript(&tools_dir, build)?;
    emit_progress(
        app,
        build.id,
        "login",
        None,
        "Войдите в Steam в открывшемся окне SteamCMD (логин, пароль, Steam Guard)…",
    );

    let mut cmd = Command::new(&exe);
    cmd.current_dir(&tools_dir);
    cmd.arg("+runscript").arg(&script);
    cmd.stdin(Stdio::inherit());
    winutil::new_console(&mut cmd);
    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Не удалось запустить SteamCMD: {e}"))?;
    {
        *lock(&handle.pid) = Some(child.id());
    }

    let mut last_percent: Option<f64> = None;
    loop {
        if handle.cancelled.load(Ordering::SeqCst) {
            winutil::kill_tree(child.id());
            let _ = child.wait();
            *lock(&handle.pid) = None;
            let _ = fs::remove_file(&script);
            let _ = fs::remove_dir_all(&content_root);
            return Err(CANCELLED.to_string());
        }
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) => {}
            Err(_) => break,
        }
        if let Some(pct) = read_progress(&log_path) {
            if last_percent.map(|p| (pct - p).abs() >= 0.5).unwrap_or(true) {
                last_percent = Some(pct);
                emit_progress(
                    app,
                    build.id,
                    "download",
                    Some(pct),
                    format!("Загрузка депо́тов… {:.0}%", pct),
                );
            }
        }
        thread::sleep(Duration::from_millis(700));
    }
    *lock(&handle.pid) = None;
    let _ = fs::remove_file(&script);

    let mut depot_dirs: Vec<PathBuf> = Vec::new();
    for depot in &build.depots {
        let wanted = format!("depot_{}", depot.id);
        let found = if content_root.join(&wanted).is_dir() {
            Some(content_root.join(&wanted))
        } else {
            find_depot_dir(&tools_dir.join("steamapps"), &wanted, 4)
        };
        match found {
            Some(dir) => depot_dirs.push(dir),
            None => {
                let hint = read_log_hint(&log_path);
                let mut msg = format!(
                    "SteamCMD не скачал депот {}. Проверьте вход в Steam (логин, пароль, Steam Guard) и повторите установку.",
                    depot.id
                );
                if !hint.is_empty() {
                    msg.push_str(&format!(" Журнал: {}", hint));
                }
                return Err(msg);
            }
        }
    }

    emit_progress(
        app,
        build.id,
        "extract",
        Some(100.0),
        "Перенос файлов сборки…",
    );
    if target_dir.exists() {
        fs::remove_dir_all(&target_dir)
            .map_err(|e| format!("Не удалось удалить старую сборку: {e}"))?;
    }
    fs::create_dir_all(&target_dir).map_err(|e| format!("Не удалось создать папку сборки: {e}"))?;
    for dir in &depot_dirs {
        move_dir_contents(dir, &target_dir)
            .map_err(|e| format!("Не удалось перенести файлы: {e}"))?;
    }
    let _ = fs::remove_dir_all(&content_root);
    let _ = fs::write(target_dir.join("steam_appid.txt"), format!("{}", APP_ID));

    let size = builds::dir_size(&target_dir);
    let marker = InstallMarker {
        build_id: build.id,
        signature: build.signature(),
        installed_at: unix_now(),
        size_bytes: size,
    };
    builds::write_marker(&target_dir, &marker)
        .map_err(|e| format!("Не удалось записать отметку установки: {e}"))?;
    Ok(())
}
