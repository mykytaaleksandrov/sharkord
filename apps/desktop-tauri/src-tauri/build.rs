fn main() {
    println!("cargo:rerun-if-env-changed=SHARKORD_TAURI_SERVER_ORIGIN");
    println!("cargo:rerun-if-changed=../dist");

    if cfg!(feature = "custom-protocol") {
        assert!(
            std::env::var_os("SHARKORD_TAURI_SERVER_ORIGIN").is_some()
                && std::env::var_os("TAURI_CONFIG").is_some(),
            "build the configured prototype with bun apps/desktop-tauri/build.ts"
        );
    }

    let manifest = tauri_build::AppManifest::new().commands(&["set_window_title"]);
    let attributes = tauri_build::Attributes::new().app_manifest(manifest);
    tauri_build::try_build(attributes).expect("failed to build the Tauri application");
}
