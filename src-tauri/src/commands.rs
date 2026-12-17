use std::sync::atomic::Ordering;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::builds::{self, BuildInfo};
use crate::state::{lock, sanitize_nickname, AppState};
use crate::steam;
use crate::updater;
use crate::winutil;

const NEWS_URL: &str = "https://csclient.pages.dev/news";
const BUILDS_URL: &str = "https://csclient.pages.dev/builds.json";
const NEWS_UA: &str = concat!(
    "CounterClient/",
    env!("CARGO_PKG_VERSION"),
    " (Windows; CounterClient WebView)"
);
const REPO_URL: &str = "https://github.com/JunDevX/CSCLIENT";
const DISCORD_URL: &str = "https://discord.gg/eA8yTy7JZ";
const SITE_URL: &str = "https://csclient.pages.dev";

#[derive(Debug, Clone, Serialize)]
pub struct BuildView {
    pub id: u32,
    pub label: String,
    pub date: String,
    pub depots: Vec<builds::DepotInfo>,
    pub has_manifests: bool,
    pub installed: bool,
    pub running: bool,
    pub installing: bool,
    pub update_available: bool,
    pub size_bytes: u64,
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Bootstrap {
    pub version: String,
    pub repo_url: String,
    pub discord_url: String,
    pub site_url: String,
    pub news_url: String,
    pub config: crate::state::Config,
    pub builds: Vec<BuildView>,
}

fn build_view(state: &AppState, build: &BuildInfo) -> BuildView {
    let dir = state.builds_dir.join(build.id.to_string());
    let marker = builds::read_marker(&dir);
    let installed = marker.is_some() && dir.is_dir();
    let signature = build.signature();
    let update_available = installed
        && build.has_manifests()
        && marker
            .as_ref()
            .map(|m| !signature.is_empty() && m.signature != signature)
            .unwrap_or(false);
    let running = lock(&state.running).contains_key(&build.id);
    let installing = lock(&state.installs).contains_key(&build.id);
    BuildView {
        id: build.id,
        label: build.display_label(),
        date: build.date.clone(),
        depots: build.depots.clone(),
        has_manifests: build.has_manifests(),
        installed,
        running,
        installing,
        update_available,
        size_bytes: marker.map(|m| m.size_bytes).unwrap_or(0),
        path: dir.to_string_lossy().to_string(),
    }
}

fn all_views(state: &AppState) -> Vec<BuildView> {
    let builds = lock(&state.builds).clone();
    builds.iter().map(|b| build_view(state, b)).collect()
}

fn find_build(state: &AppState, build_id: u32) -> Result<BuildInfo, String> {
    lock(&state.builds)
        .iter()
        .find(|b| b.id == build_id)
        .cloned()
        .ok_or_else(|| format!("Сборка {} не найдена", build_id))
}

#[tauri::command]
pub fn get_bootstrap(state: State<'_, AppState>) -> Bootstrap {
    let config = lock(&state.config).clone();
    Bootstrap {
        version: env!("CARGO_PKG_VERSION").to_string(),
        repo_url: REPO_URL.to_string(),
        discord_url: DISCORD_URL.to_string(),
        site_url: SITE_URL.to_string(),
        news_url: NEWS_URL.to_string(),
        config,
        builds: all_views(&state),
    }
}

#[tauri::command]
pub fn get_builds(state: State<'_, AppState>) -> Vec<BuildView> {
    all_views(&state)
}

#[tauri::command]
pub async fn sync_builds(app: AppHandle) -> Result<Vec<BuildView>, String> {
    let res = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<BuildView>, String> {
        let client = steam::http_client()?;
        let resp = client
            .get(BUILDS_URL)
            .header("Accept", "application/json")
            .send()
            .map_err(|e| format!("Нет связи с сайтом: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Сайт ответил кодом {}", resp.status()));
        }
        let file: builds::BuildsFile = resp
            .json()
            .map_err(|e| format!("Некорректный builds.json: {e}"))?;
        let list = builds::sanitize_list(file.builds);
        if list.is_empty() {
            return Err("Сайт вернул пустой список сборок".to_string());
        }
        let state = app.state::<AppState>();
        {
            *lock(&state.builds) = list;
        }
        Ok(all_views(&state))
    })
    .await
    .map_err(|e| format!("Ошибка синхронизации сборок: {e}"))?;
    res
}

#[tauri::command]
pub fn set_nickname(state: State<'_, AppState>, nickname: String) -> Result<String, String> {
    let clean = sanitize_nickname(&nickname);
    {
        lock(&state.config).nickname = clean.clone();
    }
    state.save_config();
    Ok(clean)
}

#[tauri::command]
pub fn set_selected_build(state: State<'_, AppState>, build_id: u32) -> Result<(), String> {
    find_build(&state, build_id)?;
    {
        lock(&state.config).selected_build = Some(build_id);
    }
    state.save_config();
    Ok(())
}

#[tauri::command]
pub fn set_bypass_steam_require(state: State<'_, AppState>, enabled: bool) -> Result<(), String> {
    if enabled {
        return Err("Обход Steam Require пока недоступен".to_string());
    }
    {
        lock(&state.config).bypass_steam_require = false;
    }
    state.save_config();
    Ok(())
}

#[tauri::command]
pub fn install_build(
    app: AppHandle,
    state: State<'_, AppState>,
    build_id: u32,
) -> Result<(), String> {
    let build = find_build(&state, build_id)?;
    if lock(&state.installs).contains_key(&build_id) {
        return Err("Установка этой сборки уже идёт".to_string());
    }
    if lock(&state.running).contains_key(&build_id) {
        return Err("Сначала закройте игру".to_string());
    }
    if !build.has_manifests() {
        return Err(format!(
            "Для сборки «{}» (Build {}) ещё не указаны манифесты депо́тов. Их добавят в builds.json — клиент подтянет список с сайта при следующем запуске.",
            build.display_label(),
            build.id
        ));
    }
    steam::start_install(app, build);
    Ok(())
}

#[tauri::command]
pub fn cancel_install(state: State<'_, AppState>, build_id: u32) -> Result<(), String> {
    let handle = lock(&state.installs).get(&build_id).cloned();
    match handle {
        Some(h) => {
            h.cancelled.store(true, Ordering::SeqCst);
            let pid = *lock(&h.pid);
            if let Some(pid) = pid {
                winutil::kill_tree(pid);
            }
            Ok(())
        }
        None => Err("Установка не запущена".to_string()),
    }
}

#[tauri::command]
pub fn play_build(
    app: AppHandle,
    state: State<'_, AppState>,
    build_id: u32,
    nickname: String,
) -> Result<(), String> {
    let clean = sanitize_nickname(&nickname);
    {
        lock(&state.config).nickname = clean.clone();
    }
    state.save_config();
    if lock(&state.installs).contains_key(&build_id) {
        return Err("Дождитесь окончания установки".to_string());
    }
    if lock(&state.running).contains_key(&build_id) {
        return Err("Игра уже запущена".to_string());
    }
    let dir = state.builds_dir.join(build_id.to_string());
    if !dir.is_dir() || builds::read_marker(&dir).is_none() {
        return Err("Сборка не установлена".to_string());
    }
    let exe = dir.join("csgo.exe");
    if !exe.is_file() {
        return Err("В папке сборки не найден csgo.exe".to_string());
    }
    let _ = std::fs::write(dir.join("steam_appid.txt"), "730");

    let mut cmd = std::process::Command::new(&exe);
    cmd.current_dir(&dir);
    cmd.args(["-steam", "-insecure", "-novid"]);
    if !clean.is_empty() {
        cmd.arg("+name").arg(&clean);
    }
    let child = cmd
        .spawn()
        .map_err(|e| format!("Не удалось запустить игру: {e}"))?;
    {
        lock(&state.running).insert(build_id, child);
    }
    let _ = app.emit(
        "build-state-changed",
        serde_json::json!({ "build_id": build_id }),
    );

    let app2 = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(700));
        let state = app2.state::<AppState>();
        let exited = {
            let mut running = lock(&state.running);
            match running.get_mut(&build_id) {
                Some(child) => match child.try_wait() {
                    Ok(Some(_)) => true,
                    Ok(None) => false,
                    Err(_) => true,
                },
                None => return,
            }
        };
        if exited {
            {
                lock(&state.running).remove(&build_id);
            }
            let _ = app2.emit(
                "build-state-changed",
                serde_json::json!({ "build_id": build_id }),
            );
            return;
        }
    });
    Ok(())
}

#[tauri::command]
pub fn close_game(app: AppHandle, state: State<'_, AppState>, build_id: u32) -> Result<(), String> {
    {
        let mut running = lock(&state.running);
        let child = running
            .get_mut(&build_id)
            .ok_or_else(|| "Игра не запущена".to_string())?;
        let _ = child.kill();
    }
    let _ = app.emit(
        "build-state-changed",
        serde_json::json!({ "build_id": build_id }),
    );
    Ok(())
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<updater::UpdateCheck, String> {
    let res = tauri::async_runtime::spawn_blocking(move || updater::check(&app))
        .await
        .map_err(|e| format!("Ошибка проверки обновлений: {e}"))?;
    res
}

#[tauri::command]
pub async fn run_update(app: AppHandle) -> Result<(), String> {
    let res = tauri::async_runtime::spawn_blocking(move || updater::run_update(&app))
        .await
        .map_err(|e| format!("Ошибка обновления: {e}"))?;
    res
}

#[tauri::command]
pub fn open_external(url: String) -> Result<(), String> {
    let allowed = url == REPO_URL
        || url.starts_with("https://github.com/JunDevX/CSCLIENT/")
        || url == DISCORD_URL
        || url == SITE_URL
        || url.starts_with("https://csclient.pages.dev/")
        || url.starts_with("https://steamdb.info/")
        || url.starts_with("https://steamcommunity.com/");
    if !allowed {
        return Err("Ссылка не входит в список разрешённых".to_string());
    }
    winutil::open_url(&url)
}

#[tauri::command]
pub async fn set_news_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let w = width.max(0.0);
    let h = height.max(0.0);
    if let Some(webview) = app.get_webview("news") {
        webview
            .set_position(tauri::LogicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
        webview
            .set_size(tauri::LogicalSize::new(w, h))
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    if w < 10.0 || h < 10.0 {
        return Ok(());
    }
    let window = app
        .get_window("main")
        .ok_or_else(|| "Главное окно не найдено".to_string())?;
    let url: tauri::Url = NEWS_URL
        .parse()
        .map_err(|e| format!("Некорректный адрес новостей: {e}"))?;
    let builder = tauri::webview::WebviewBuilder::new("news", tauri::WebviewUrl::External(url))
        .user_agent(NEWS_UA)
        .on_navigation(|url| {
            url.host_str()
                .map(|host| host == "csclient.pages.dev")
                .unwrap_or(false)
        });
    window
        .add_child(
            builder,
            tauri::LogicalPosition::new(x, y),
            tauri::LogicalSize::new(w, h),
        )
        .map_err(|e| format!("Не удалось открыть новости: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn set_news_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if let Some(webview) = app.get_webview("news") {
        if visible {
            webview.show().map_err(|e| e.to_string())?;
        } else {
            webview.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
