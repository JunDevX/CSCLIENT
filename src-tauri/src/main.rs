#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod builds;
mod commands;
mod state;
mod steam;
mod updater;
mod winutil;

use state::AppState;
use tauri::{Manager, RunEvent};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let app_state = AppState::new(app.handle())?;
            app.manage(app_state);

            let window = tauri::Window::builder(app, "main")
                .title("CounterClient")
                .inner_size(1120.0, 720.0)
                .min_inner_size(900.0, 600.0)
                .resizable(true)
                .center()
                .build()?;

            let ui = tauri::webview::WebviewBuilder::new(
                "ui",
                tauri::WebviewUrl::App("index.html".into()),
            )
            .auto_resize();

            window.add_child(
                ui,
                tauri::LogicalPosition::new(0.0, 0.0),
                tauri::LogicalSize::new(1120.0, 720.0),
            )?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_bootstrap,
            commands::get_builds,
            commands::sync_builds,
            commands::set_nickname,
            commands::set_selected_build,
            commands::set_bypass_steam_require,
            commands::install_build,
            commands::cancel_install,
            commands::play_build,
            commands::close_game,
            commands::check_update,
            commands::run_update,
            commands::open_external,
            commands::set_news_bounds,
            commands::set_news_visible,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if let RunEvent::Exit = event {
                state::shutdown(app_handle);
            }
        });
}
