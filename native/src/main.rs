use std::cell::Cell;
use std::process::{Child, Command, Stdio};
use std::rc::Rc;
use std::time::Duration;

use adw::prelude::*;
use gtk::gio;
use gtk::glib;
use gtk::prelude::*;
use webkit::WebView;

const DEFAULT_PORT: u16 = 8584;

fn main() {
    adw::init().expect("failed to init libadwaita");
    let app = adw::Application::builder()
        .application_id("dev.exiledexchange2.native")
        .build();

    app.connect_activate(build_ui);
    app.run();
}

fn build_ui(app: &adw::Application) {
    let backend = Rc::new(spawn_backend().expect("failed to spawn native backend"));
    wait_for_backend(DEFAULT_PORT);

    let window = adw::ApplicationWindow::builder()
        .application(app)
        .default_width(1200)
        .default_height(780)
        .title("Exiled Exchange 2")
        .build();

    let header = adw::HeaderBar::new();
    let status = gtk::Label::new(Some("Native host mode (Wayland-first sidebar)"));
    header.pack_start(&status);

    let content = gtk::Box::new(gtk::Orientation::Vertical, 0);
    content.append(&header);

    let webview = WebView::new();
    webview.load_uri(&format!("http://127.0.0.1:{DEFAULT_PORT}/index.html"));
    content.append(&webview);
    window.set_content(Some(&content));

    let visible = Rc::new(Cell::new(true));
    let action = gio::SimpleAction::new("toggle-overlay", None);
    {
        let visible = visible.clone();
        let window = window.clone();
        action.connect_activate(move |_, _| {
            let is_visible = visible.get();
            if is_visible {
                window.hide();
            } else {
                window.present();
            }
            visible.set(!is_visible);
        });
    }
    app.add_action(&action);
    app.set_accels_for_action("app.toggle-overlay", &["<Ctrl>space"]);

    {
        let mut backend = backend;
        app.connect_shutdown(move |_| {
            let _ = backend.kill();
        });
    }

    window.present();
}

fn spawn_backend() -> anyhow::Result<Child> {
    let cmd = std::env::var("EE2_BACKEND_CMD")
        .unwrap_or_else(|_| "node ../main/dist/native-backend.js --listen=127.0.0.1:8584".to_string());
    let mut parts = cmd.split_whitespace();
    let executable = parts.next().ok_or_else(|| anyhow::anyhow!("empty backend command"))?;
    let args: Vec<&str> = parts.collect();
    let child = Command::new(executable)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::inherit())
        .stderr(Stdio::inherit())
        .spawn()?;
    Ok(child)
}

fn wait_for_backend(port: u16) {
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .expect("failed to build tokio runtime");
    runtime.block_on(async move {
        for _ in 0..80 {
            if reqwest::get(format!("http://127.0.0.1:{port}/config"))
                .await
                .map(|r| r.status().is_success())
                .unwrap_or(false)
            {
                return;
            }
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
    });
}
