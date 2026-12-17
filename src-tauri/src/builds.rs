use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DepotInfo {
    pub id: u32,
    #[serde(default)]
    pub manifest: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuildInfo {
    pub id: u32,
    #[serde(default)]
    pub date: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub depots: Vec<DepotInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BuildsFile {
    #[serde(default)]
    pub updated: String,
    pub builds: Vec<BuildInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstallMarker {
    pub build_id: u32,
    pub signature: String,
    pub installed_at: u64,
    #[serde(default)]
    pub size_bytes: u64,
}

const EMBEDDED_BUILDS: &str = include_str!("../builds.json");

pub fn load_embedded() -> Vec<BuildInfo> {
    match serde_json::from_str::<BuildsFile>(EMBEDDED_BUILDS) {
        Ok(file) => sanitize_list(file.builds),
        Err(_) => Vec::new(),
    }
}

pub fn sanitize_list(builds: Vec<BuildInfo>) -> Vec<BuildInfo> {
    let mut out: Vec<BuildInfo> = Vec::new();
    for build in builds {
        if build.id == 0 {
            continue;
        }
        if out.iter().any(|b| b.id == build.id) {
            continue;
        }
        out.push(build);
    }
    out
}

impl BuildInfo {
    pub fn has_manifests(&self) -> bool {
        !self.depots.is_empty()
            && self.depots.iter().all(|d| {
                let m = d.manifest.trim();
                !m.is_empty() && m.chars().all(|c| c.is_ascii_digit())
            })
    }

    pub fn signature(&self) -> String {
        self.depots
            .iter()
            .map(|d| format!("{}:{}", d.id, d.manifest.trim()))
            .collect::<Vec<_>>()
            .join("|")
    }

    pub fn display_label(&self) -> String {
        let label = self.label.trim();
        if label.is_empty() {
            format!("Build {}", self.id)
        } else {
            label.to_string()
        }
    }
}

pub fn marker_path(build_dir: &Path) -> PathBuf {
    build_dir.join(".counterclient.json")
}

pub fn read_marker(build_dir: &Path) -> Option<InstallMarker> {
    let text = fs::read_to_string(marker_path(build_dir)).ok()?;
    serde_json::from_str::<InstallMarker>(&text).ok()
}

pub fn write_marker(build_dir: &Path, marker: &InstallMarker) -> std::io::Result<()> {
    let text = serde_json::to_string_pretty(marker).unwrap_or_else(|_| "{}".to_string());
    fs::write(marker_path(build_dir), text)
}

pub fn dir_size(path: &Path) -> u64 {
    let mut total = 0u64;
    if let Ok(entries) = fs::read_dir(path) {
        for entry in entries.flatten() {
            let p = entry.path();
            if let Ok(meta) = entry.metadata() {
                if meta.is_dir() {
                    total = total.saturating_add(dir_size(&p));
                } else {
                    total = total.saturating_add(meta.len());
                }
            }
        }
    }
    total
}
