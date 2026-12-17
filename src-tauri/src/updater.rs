use std::fs::{self, File};
use std::io::{Read, Write};
use std::sync::atomic::Ordering;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager};

use crate::state::AppState;

const RELEASES_API: &str = "https://api.github.com/repos/JunDevX/CSCLIENT/releases/latest";

#[derive(Debug, Clone, Serialize)]
pub struct UpdateCheck {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub available: bool,
    pub notes: String,
    pub download_url: Option<String>,
    pub asset_name: Option<String>,
    pub sha256: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateProgress {
    pub stage: String,
    pub percent: Option<f64>,
    pub message: String,
}

fn emit(app: &AppHandle, stage: &str, percent: Option<f64>, message: impl Into<String>) {
    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: stage.to_string(),
            percent,
            message: message.into(),
        },
    );
}

fn parse_version(version: &str) -> Vec<u64> {
    version
        .trim()
        .trim_start_matches('v')
        .split('.')
        .map(|part| {
            part.chars()
                .take_while(|c| c.is_ascii_digit())
                .collect::<String>()
                .parse::<u64>()
                .unwrap_or(0)
        })
        .collect()
}

pub fn is_newer(latest: &str, current: &str) -> bool {
    let a = parse_version(latest);
    let b = parse_version(current);
    let len = a.len().max(b.len());
    for i in 0..len {
        let x = *a.get(i).unwrap_or(&0);
        let y = *b.get(i).unwrap_or(&0);
        if x != y {
            return x > y;
        }
    }
    false
}

fn format_bytes(bytes: u64) -> String {
    let b = bytes as f64;
    if b >= 1024.0 * 1024.0 * 1024.0 {
        format!("{:.2} ГБ", b / (1024.0 * 1024.0 * 1024.0))
    } else if b >= 1024.0 * 1024.0 {
        format!("{:.1} МБ", b / (1024.0 * 1024.0))
    } else if b >= 1024.0 {
        format!("{:.0} КБ", b / 1024.0)
    } else {
        format!("{:.0} Б", b)
    }
}

fn parse_sums(text: &str, asset_name: &str) -> Option<String> {
    for line in text.lines() {
        let mut parts = line.split_whitespace();
        let hash = parts.next()?;
        let name = parts.next().unwrap_or("").trim_start_matches('*');
        if name == asset_name && hash.len() == 64 && hash.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(hash.to_string());
        }
    }
    None
}

fn fetch_sha256(
    client: &reqwest::blocking::Client,
    sums_url: Option<&str>,
    asset_name: &str,
    digest: Option<&str>,
) -> Option<String> {
    if let Some(url) = sums_url {
        if let Ok(resp) = client.get(url).send() {
            if resp.status().is_success() {
                if let Ok(text) = resp.text() {
                    if let Some(hash) = parse_sums(&text, asset_name) {
                        return Some(hash);
                    }
                }
            }
        }
    }
    if let Some(d) = digest {
        let clean = d.trim().trim_start_matches("sha256:");
        if clean.len() == 64 && clean.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(clean.to_string());
        }
    }
    None
}

pub fn check(app: &AppHandle) -> Result<UpdateCheck, String> {
    let current = app.package_info().version.to_string();
    let client = crate::steam::http_client()?;
    let resp = client
        .get(RELEASES_API)
        .header("Accept", "application/vnd.github+json")
        .send()
        .map_err(|e| format!("Нет связи с GitHub: {e}"))?;

    if resp.status().as_u16() == 404 {
        return Ok(UpdateCheck {
            current_version: current,
            latest_version: None,
            available: false,
            notes: String::new(),
            download_url: None,
            asset_name: None,
            sha256: None,
            message: "Релизы ещё не опубликованы".to_string(),
        });
    }
    if !resp.status().is_success() {
        return Err(format!("GitHub ответил кодом {}", resp.status()));
    }
    let json: serde_json::Value = resp
        .json()
        .map_err(|e| format!("Некорректный ответ GitHub: {e}"))?;

    let tag = json
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let latest = tag.trim().trim_start_matches('v').to_string();
    let notes = json
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let empty: Vec<serde_json::Value> = Vec::new();
    let assets = json
        .get("assets")
        .and_then(|v| v.as_array())
        .unwrap_or(&empty);

    let mut chosen: Option<(String, String, Option<String>)> = None;
    for asset in assets {
        let name = asset.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let url = asset
            .get("browser_download_url")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if name.to_lowercase().ends_with("-setup.exe") && !url.is_empty() {
            let digest = asset
                .get("digest")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            chosen = Some((name.to_string(), url.to_string(), digest));
            break;
        }
    }
    let sums_url = assets
        .iter()
        .find(|a| a.get("name").and_then(|v| v.as_str()) == Some("SHA256SUMS.txt"))
        .and_then(|a| a.get("browser_download_url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let newer = !latest.is_empty() && is_newer(&latest, &current);
    match chosen {
        Some((name, url, digest)) => {
            let sha256 = fetch_sha256(&client, sums_url.as_deref(), &name, digest.as_deref());
            let available = newer && sha256.is_some();
            let message = if available {
                format!("Доступна версия {}", latest)
            } else if newer {
                format!(
                    "Версия {} есть в релизах, но контрольная сумма не найдена",
                    latest
                )
            } else {
                format!("Установлена последняя версия ({})", current)
            };
            Ok(UpdateCheck {
                current_version: current,
                latest_version: Some(latest),
                available,
                notes,
                download_url: Some(url),
                asset_name: Some(name),
                sha256,
                message,
            })
        }
        None => Ok(UpdateCheck {
            current_version: current,
            latest_version: if latest.is_empty() {
                None
            } else {
                Some(latest)
            },
            available: false,
            notes,
            download_url: None,
            asset_name: None,
            sha256: None,
            message: "В последнем релизе нет установщика".to_string(),
        }),
    }
}

pub fn run_update(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    if state.updating.swap(true, Ordering::SeqCst) {
        return Err("Обновление уже выполняется".to_string());
    }
    let result = do_update(app);
    if result.is_err() {
        state.updating.store(false, Ordering::SeqCst);
    }
    result
}

fn do_update(app: &AppHandle) -> Result<(), String> {
    emit(app, "check", None, "Проверка обновлений…");
    let info = check(app)?;
    if !info.available {
        emit(app, "up-to-date", Some(100.0), info.message.clone());
        return Ok(());
    }
    let url = info
        .download_url
        .clone()
        .ok_or_else(|| "В релизе нет установщика".to_string())?;
    let name = info
        .asset_name
        .clone()
        .unwrap_or_else(|| "CounterClient-setup.exe".to_string());
    let expected = info.sha256.clone().ok_or_else(|| {
        "В релизе нет контрольной суммы SHA-256 — обновление отменено".to_string()
    })?;

    emit(
        app,
        "download",
        Some(0.0),
        format!(
            "Загрузка CounterClient {}…",
            info.latest_version.clone().unwrap_or_default()
        ),
    );
    let temp_dir = std::env::temp_dir().join("CounterClient").join("update");
    fs::create_dir_all(&temp_dir)
        .map_err(|e| format!("Не удалось создать временную папку: {e}"))?;
    let installer = temp_dir.join(&name);
    let part = temp_dir.join(format!("{}.part", name));

    let client = crate::steam::http_client()?;
    let mut resp = client
        .get(&url)
        .send()
        .map_err(|e| format!("Ошибка загрузки обновления: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Сервер обновлений ответил {}", resp.status()));
    }
    let total = resp.content_length();
    let mut file = File::create(&part).map_err(|e| format!("Не удалось создать файл: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    let mut done = 0u64;
    let mut last_emit = 0u64;
    loop {
        let n = resp
            .read(&mut buf)
            .map_err(|e| format!("Ошибка загрузки: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n])
            .map_err(|e| format!("Ошибка записи: {e}"))?;
        hasher.update(&buf[..n]);
        done += n as u64;
        if done - last_emit >= 131_072 || Some(done) == total {
            last_emit = done;
            let pct = total
                .filter(|t| *t > 0)
                .map(|t| ((done as f64 / t as f64) * 100.0).min(100.0));
            emit(
                app,
                "download",
                pct,
                format!(
                    "Загрузка обновления… {} / {}",
                    format_bytes(done),
                    format_bytes(total.unwrap_or(0))
                ),
            );
        }
    }
    file.flush().ok();
    let actual = hex::encode(hasher.finalize());
    if !actual.eq_ignore_ascii_case(expected.trim()) {
        let _ = fs::remove_file(&part);
        return Err("Контрольная сумма SHA-256 не совпала — загрузка отклонена".to_string());
    }
    if installer.exists() {
        let _ = fs::remove_file(&installer);
    }
    fs::rename(&part, &installer).map_err(|e| format!("Не удалось сохранить установщик: {e}"))?;

    emit(
        app,
        "install",
        Some(100.0),
        "Хэш проверен. Запуск установщика обновления…",
    );
    let mut cmd = std::process::Command::new(&installer);
    cmd.current_dir(&temp_dir);
    cmd.spawn()
        .map_err(|e| format!("Не удалось запустить установщик: {e}"))?;
    thread::sleep(Duration::from_millis(400));
    app.exit(0);
    Ok(())
}
