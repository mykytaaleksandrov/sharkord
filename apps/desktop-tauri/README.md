# Sharkord Tauri prototype

This is the Windows x64 Tauri prototype for one configured Sharkord server. It
embeds the existing React production client in one WebView2 window and uses the
stock Sharkord server. The current Electron app remains the fallback. See
[ADR-001](../../docs/desktop-rust/ADR-001-desktop-runtime.md) and
[Phase 1C report](../../docs/desktop-rust/PHASE-1C-REPORT.md).

## Build and run

Use Bun 1.4.4, Node.js, the x64 Rust MSVC toolchain, Visual Studio C++ Build
Tools with a Windows SDK, and the Evergreen WebView2 runtime. The build invokes
Cargo directly. The Tauri CLI is optional for inspecting the environment. See
[Tauri's Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows).

From a PowerShell in the repository root, configure one HTTPS lab origin trusted
by Windows. Include the port if it differs from 443. Use a server that matches
the client build version and permits password login. Include
`https://tauri.localhost` in its HTTP allowed origins and in any WebSocket
origin policy at the reverse proxy. Keep the allowed origins needed by the
hosted client and Electron. The
[trusted HTTPS lab](../../docs/desktop-rust/PHASE-1C-LAB.md) has a production
server setup and a packaged two-client smoke test.

```powershell
bun install --frozen-lockfile
$env:SHARKORD_TAURI_SERVER_ORIGIN = 'https://sharkord.example.com'
bun apps/desktop-tauri/build.ts
& .\apps\desktop-tauri\src-tauri\target\release\sharkord-tauri.exe
```

The executable embeds `apps/desktop-tauri/dist`. It serves the entry at
`https://tauri.localhost/`. Development builds use the same bundle workflow.
There is no Vite dev-server origin in the shell. Rebuild to change servers. Sign
in with an existing account or paste a code or an invite link for the configured
server. A server password prompt appears separately when required.

## Trust boundary

- The only custom Tauri command, `set_window_title`, is granted to the local
  `main` webview. Rust rechecks the current URL and label. The command accepts a
  nonblank title of at most 256 UTF-8 bytes, rejects control characters and bidi
  overrides, and keeps a fixed application prefix. The typed adapter leaves
  Electron's versioned bridge negotiation intact.
- The enforced CSP permits bundled scripts and local WebAssembly. Cached blob
  worklet modules use their bundled URLs in this build. The CSP grants the
  configured host HTTPS and WSS connections and HTTPS image and media loads.
  Pre-login discovery, join and refresh component imports, and settings-tab
  imports are disabled in the Tauri bundle. The server continues to run its
  existing plugins and enforce its permissions.
- Top-level navigation stays on the bundled entry. Attachment cards and search
  results fetch the server's file URL and save a local blob through WebView2
  using its default download destination. The shell denies remote downloads and
  popups. The bundle receives no native shell, filesystem or opener permission.
  Camera and microphone requests follow WebView2 consent. The shell denies other
  browser permission requests.
- The WebView2 profile lives under
  `%LOCALAPPDATA%\com.sharkord.tauri-prototype.<origin-hash>\WebView2`. The
  active token lives in renderer memory. Restart, reload and disconnect require
  a fresh sign-in. An interrupted connection can reuse its valid token.
  OIDC-only deployments and remember-me are deferred.

## Verification and fallback

Build once before running the Cargo checks so the context macro can embed the
frontend assets.

```powershell
bun test apps/desktop-tauri/build-config.test.ts
bun run --filter client check-types
cargo fmt --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml --check
cargo test --locked --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml
cargo clippy --locked --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml --all-targets -- -D warnings
```

With a disposable plugin-enabled server, verify the Tauri sign-in screen before
login, after the join response advertises plugin components, and after toggling
the plugin off and on. In each case the Tauri webview should omit plugin bundle
requests and UI. Confirm that the hosted client can still render the plugin.
Verify that a remote module is refused by CSP and an external link leaves the
Tauri window at its local origin. With a test account, confirm that a server
version mismatch offers the Electron fallback.

On a version mismatch, close Tauri, open the existing Sharkord Electron app, add
the same HTTPS origin, and sign in. Electron loads the UI served by that
deployment. The application version check is independent of the Electron bridge
version. Hardware media validation, signing and installer delivery remain
subsequent work.
