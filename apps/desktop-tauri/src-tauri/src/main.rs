#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    webview::{DownloadEvent, NewWindowResponse, PermissionKind, PermissionResponse},
    Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

const WEBVIEW_LABEL: &str = "main";
const APP_HOST: &str = "tauri.localhost";
const MAX_TITLE_BYTES: usize = 256;

fn is_local_app_page(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some(APP_HOST)
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
        && matches!(url.path(), "/" | "/index.html")
}

fn is_local_attachment_blob(url: &Url) -> bool {
    // allow the local bundle to save fetched attachments through WebView2
    url.scheme() == "blob" && url.origin().ascii_serialization() == "https://tauri.localhost"
}

fn is_valid_title(title: &str) -> bool {
    !title.trim().is_empty()
        && title.len() <= MAX_TITLE_BYTES
        && !title.chars().any(|character| {
            character.is_control()
                || matches!(character, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
}

#[tauri::command]
fn set_window_title(window: WebviewWindow, title: String) -> Result<(), String> {
    let url = window.url().map_err(|_| "Cannot identify the caller")?;

    if window.label() != WEBVIEW_LABEL || !is_local_app_page(&url) {
        return Err("This webview cannot update the window title".into());
    }

    if !is_valid_title(&title) {
        return Err("Invalid window title".into());
    }

    window
        .set_title(&format!("Sharkord Tauri Prototype | {title}"))
        .map_err(|_| "Could not update the window title".into())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let profile = app.path().app_local_data_dir()?.join("WebView2");

            WebviewWindowBuilder::new(app, WEBVIEW_LABEL, WebviewUrl::App("index.html".into()))
                .title("Sharkord Tauri Prototype")
                .inner_size(1200.0, 800.0)
                .use_https_scheme(true)
                .devtools(false)
                .data_directory(profile)
                .on_navigation(is_local_app_page)
                .on_new_window(|_, _| NewWindowResponse::Deny)
                .on_permission_request(|_, kind| match kind {
                    PermissionKind::Microphone | PermissionKind::Camera => {
                        PermissionResponse::Default
                    }
                    _ => PermissionResponse::Deny,
                })
                .on_download(|webview, event| {
                    if let DownloadEvent::Requested { url, .. } = event {
                        return webview.url().is_ok_and(|page| is_local_app_page(&page))
                            && is_local_attachment_blob(&url);
                    }

                    true
                })
                .build()?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![set_window_title])
        .run(tauri::generate_context!())
        .expect("failed to run the Sharkord Tauri prototype");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn navigation_only_allows_the_bundled_entry() {
        for url in [
            "https://tauri.localhost/",
            "https://tauri.localhost/index.html?invite=123#fragment",
        ] {
            assert!(is_local_app_page(&Url::parse(url).unwrap()), "{url}");
        }

        for url in [
            "http://tauri.localhost/",
            "https://tauri.localhost:444/",
            "https://tauri.localhost.example/",
            "https://name@tauri.localhost/",
            "https://tauri.localhost/asset.js",
            "https://example.com/",
            "file:///index.html",
            "sharkord://desktop/",
            "about:blank",
        ] {
            assert!(!is_local_app_page(&Url::parse(url).unwrap()), "{url}");
        }
    }

    #[test]
    fn downloads_only_allow_local_blobs() {
        let local = Url::parse("blob:https://tauri.localhost/attachment").unwrap();
        assert!(is_local_attachment_blob(&local));
        assert!(!is_local_app_page(&local));

        for url in [
            "https://tauri.localhost/index.html",
            "https://sharkord.example/public/file",
            "blob:http://tauri.localhost/attachment",
            "blob:https://tauri.localhost:8443/attachment",
            "blob:https://tauri.localhost.example/attachment",
            "blob:null/attachment",
            "data:text/plain,attachment",
            "file:///attachment",
        ] {
            assert!(
                !is_local_attachment_blob(&Url::parse(url).unwrap()),
                "{url}"
            );
        }
    }

    #[test]
    fn title_is_bounded_in_bytes_and_rejects_control_characters() {
        assert!(is_valid_title(&"é".repeat(MAX_TITLE_BYTES / 2)));
        assert!(!is_valid_title(&"é".repeat(MAX_TITLE_BYTES / 2 + 1)));

        for title in [
            "",
            "  ",
            "line\nbreak",
            "null\0byte",
            "bidi\u{202e}override",
        ] {
            assert!(!is_valid_title(title), "{title:?}");
        }
    }
}
