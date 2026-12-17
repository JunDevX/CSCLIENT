use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Child;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex, MutexGuard};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::builds::BuildInfo;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Config {
    #[serde(default)]
    pub nickname: String,
    #[serde(default)]
    pub selected_build: Option<u32>,
    #[serde(default)]
    pub bypass_steam_require: bool,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            nickname: String::new(),
            selected_build: None,
            bypass_steam_require: false,
        }
    }
}

pub struct InstallHandle {
    pub pid: Mutex<Option<u32>>,
    pub cancelled: AtomicBool,
}

impl InstallHandle {
    pub fn new() -> Self {
        Self {
            pid: Mutex::new(None),
            cancelled: AtomicBool::new(false),
        }
    }
}

pub struct AppState {
    pub builds_dir: PathBuf,
    pub tools_dir: PathBuf,
    pub config_path: PathBuf,
    pub config: Mutex<Config>,
    pub builds: Mutex<Vec<BuildInfo>>,
    pub running: Mutex<HashMap<u32, Child>>,
    pub installs: Mutex<HashMap<u32, Arc<InstallHandle>>>,
    pub updating: AtomicBool,
}

pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl AppState {
    pub fn new(app: &AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let data_dir = app.path().app_data_dir()?;
        fs::create_dir_all(&data_dir)?;
        let builds_dir = data_dir.join("builds");
        fs::create_dir_all(&builds_dir)?;
        let tools_dir = data_dir.join("steamcmd");
        let config_path = data_dir.join("config.json");
        let config = load_config(&config_path);
        Ok(Self {
            builds_dir,
            tools_dir,
            config_path,
            config: Mutex::new(config),
            builds: Mutex::new(crate::builds::load_embedded()),
            running: Mutex::new(HashMap::new()),
            installs: Mutex::new(HashMap::new()),
            updating: AtomicBool::new(false),
        })
    }

    pub fn save_config(&self) {
        let cfg = lock(&self.config).clone();
        let _ = save_config(&self.config_path, &cfg);
    }
}

fn load_config(path: &Path) -> Config {
    match fs::read_to_string(path) {
        Ok(text) => match serde_json::from_str::<Config>(&text) {
            Ok(mut cfg) => {
                cfg.bypass_steam_require = false;
                cfg.nickname = sanitize_nickname(&cfg.nickname);
                cfg
            }
            Err(_) => Config::default(),
        },
        Err(_) => Config::default(),
    }
}

fn save_config(path: &Path, cfg: &Config) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let text = serde_json::to_string_pretty(cfg).unwrap_or_else(|_| "{}".to_string());
    fs::write(path, text)
}

pub fn sanitize_nickname(input: &str) -> String {
    input
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.' | '[' | ']'))
        .take(32)
        .collect()
}

pub fn shutdown(app: &AppHandle) {
    if let Some(state) = app.try_state::<AppState>() {
        let pids: Vec<u32> = lock(&state.installs)
            .values()
            .filter_map(|handle| *lock(&handle.pid))
            .collect();
        for pid in pids {
            crate::winutil::kill_tree(pid);
        }
        let mut running = lock(&state.running);
        for (_, child) in running.iter_mut() {
            let _ = child.kill();
        }
    }
}
