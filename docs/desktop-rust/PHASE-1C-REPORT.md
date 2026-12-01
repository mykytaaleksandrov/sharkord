# Phase 1C trusted server integration

2026-12-01 · Windows x64 · development base `220b3111`.
[Issue #5](https://github.com/mykytaaleksandrov/sharkord/issues/5) ·
[Merged Phase 1B prototype](https://github.com/mykytaaleksandrov/sharkord/pull/13)

## Design

- The bundled client derives HTTPS API and WSS destinations from the same
  configured origin. WebView2 remains on `https://tauri.localhost`, with a
  distinct profile for each configured server origin. The Tauri session token
  lives in memory. Disconnect and reload clear the active session. Remember-me
  and OIDC stay deferred.
- The standard login, handshake, server password and join routes govern the
  connection. Reconnect retires the socket, subscriptions and file-token refresh
  timer, then repeats join. Active conversations fetch fresh history after
  rejoin. The server continues enforcing channel access and token expiry and
  revocation. The Tauri version alert displays both application versions and
  gives the Electron fallback. Electron bridge negotiation is separate.
- Tauri accepts a pasted invite code or a link to its configured server. Login,
  discovery and signed downloads reject HTTP redirects. Upload keeps XHR
  progress and sends the bearer token in the standard Authorization header,
  which browsers strip on a cross-origin redirect. Server CORS explicitly lists
  that header and preserves the Origin cache variation on file responses.
  Existing clients can still send `x-token`.
- Attachment links fetch the authorized file with cache bypass and download a
  local object URL. The Rust handler permits downloads from the bundled page for
  local HTTPS blob URLs. WebView2 selects the destination. The app adds no IPC
  command or filesystem capability. CSP, navigation, and disabled client-side
  plugin imports remain part of the download trust boundary. Signed file links
  are bearer capabilities for their TTL. A user's session revocation does not
  revoke a previously issued file link.

## Verification environment

The packaged app used WebView2 `158.0.4370.45`, Windows build `26300`, Bun
`1.4.4`, and Rust MSVC `1.100.1`. Caddy `2.11.9` terminated TLS on loopback and
forwarded requests to the production Sharkord `0.0.33` executable. WebView2 used
the Windows user trust store with a disposable CA. The two processes used
independent profiles, with the second set through the WebView2 lab environment
override. Playwright CDP observed normal traffic without routing or intercepting
requests.

The recorded HTTP Origin on `/info` and WSS upgrade Origin were both
`https://tauri.localhost`. The backend sent that exact HTTP CORS origin. Caddy
applied the WebSocket origin policy shown in the [lab setup](PHASE-1C-LAB.md).
The first malformed test certificate was refused.

## Direct integration evidence

| Case                      | Observed result                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Packaged two-account chat | Both accounts joined the production server with its server password. The form rejected an invalid account password and an incorrect server password. General loaded its seeded history and both users received each other's messages. Restricted Text was visible only to the owner. The server returned `FORBIDDEN` when a direct member WSS request targeted that channel.  |
| Reconnect                 | A forced Caddy reload closed both real sockets. Both clients rejoined, read history and received the next message. CDP counted one `messages.onNew` subscription on each owner socket.                                                                                                                                                                                        |
| Attachments and invites   | WebView2 preflighted the custom upload headers, POST returned 200, and a signed image preview decoded. The downloaded 68-byte PNG matched the upload. The real signed endpoint returned 200 while valid, 403 without a signature or after expiry, and 404 after deletion. The packaged form rejected an off-origin invite link and registered a new account from a valid one. |
| Sessions and storage      | Logout and reload returned to sign-in with no token in either Web Storage area. A second packaged origin on port 5544 had neither the saved identity nor a profile marker from port 5543. Real WSS handshakes rejected invalid, expired and revoked tokens. The new token issued after a password change joined.                                                              |
| Packaged security         | CDP observed enforced script CSP, disabled plugin discovery and component loading, remote navigation and popup denial, the window IPC ACL, geolocation denial, and the bundled RNNoise WASM startup. Cargo covers the Rust navigation, title and blob-download policy. Caddy denied the unexpected WebSocket Origin with HTTP 403.                                            |

## Compatibility

- Packaged client 0.0.33 joined the matching production server over WSS.
- Packaged client 0.0.33 showed both versions and the fallback instructions
  against the checksum-verified Sharkord 0.0.32 Windows release.
- The same packaged client produced the other mismatch message against a 0.0.34
  version fixture compiled from the current server source. That verifies the
  production handshake and UI behavior for a higher version. The fixture does
  not represent a separate upstream release.
- Electron 44.10.2, using a separate lab profile, signed in to the 0.0.32 HTTPS
  origin and joined with the UI served by that deployment. The hosted view
  negotiated desktop bridge v1.

## Build and regression evidence

| Command                                                                                                                                                             | Observed result                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cargo fmt --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml --check`                                                                                         | Passed.                                                                                                                                                                                                                                                                                   |
| `cargo test --offline --locked --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml`                                                                             | Three passed, including the local-blob download policy.                                                                                                                                                                                                                                   |
| `cargo clippy --offline --locked --manifest-path apps/desktop-tauri/src-tauri/Cargo.toml --all-targets -- -D warnings`                                              | Passed.                                                                                                                                                                                                                                                                                   |
| `bun test apps/desktop-tauri/build-config.test.ts apps/client/src/helpers/__tests__/get-file-url.test.ts apps/client/src/screens/connect/__tests__/helpers.test.ts` | 20 passed, including three build configuration checks.                                                                                                                                                                                                                                    |
| `bun run --filter client check-types` and `bun run --filter client lint`                                                                                            | Passed. Client lint reported four existing fast-refresh warnings.                                                                                                                                                                                                                         |
| `bun apps/desktop-tauri/build.ts` with `SHARKORD_TAURI_SERVER_ORIGIN=https://127.0.0.1:5543`                                                                        | Packaged release built and launched.                                                                                                                                                                                                                                                      |
| `bun run build` from `apps/desktop`                                                                                                                                 | Electron renderer, preload and main built.                                                                                                                                                                                                                                                |
| `bun run build` from `apps/server`                                                                                                                                  | Final build passed for Windows x64, Linux x64 and arm64, and macOS arm64. An intermediate run returned an expired GitHub download URL for the Linux mediasoup worker. The lab used a Windows executable compiled from the same production inputs with the matching cached Windows worker. |
| `bun run synci18n` from `packages/scripts`                                                                                                                          | No missing keys introduced by this change. Existing desktop locale gaps were reported.                                                                                                                                                                                                    |
| `bun run magic` from the repository root                                                                                                                            | Client and server type checks passed. The aggregate command stopped on the Windows Electron `@vencord/venmic` type error.                                                                                                                                                                 |
| `bun run lint` from the repository root                                                                                                                             | The same two existing unused `_search` bindings failed in the server test workspace.                                                                                                                                                                                                      |
| `bun run db:check` from `apps/server`                                                                                                                               | Passed.                                                                                                                                                                                                                                                                                   |
| `bun run test` from the repository root                                                                                                                             | 2,617 passed (225 shared, 217 client, 169 Electron, 2,006 server), three skipped. The server reproduced migration teardown `EBUSY` and the symlink fixture `EPERM`.                                                                                                                       |
| `bun test src/http/__tests__/healthz.test.ts src/http/__tests__/upload.test.ts src/http/__tests__/public.test.ts` from `apps/server`                                | 110 passed, including bearer authorization, CORS preflight and signed-file restrictions.                                                                                                                                                                                                  |
| `bun run test:e2e` with CI and Chromium                                                                                                                             | The final run recorded 55 passed, one passing on retry, and two skipped. Windows teardown failed removing `e2e-data/db.sqlite`. The initial run also failed the channel pagination check. Removing the added loading reset restored it.                                                   |

The Phase 0 and Phase 1B Windows failures remain tracked in
[Issue #2](https://github.com/mykytaaleksandrov/sharkord/issues/2).
[Phase 0 baseline](TEST_MATRIX.md)

## Readiness

The production setup, build and launch commands, origin policy, smoke driver and
manual follow-ups are in the [trusted HTTPS lab](PHASE-1C-LAB.md). Phase 1C is
scoped to application connectivity. Installer signing, auto-update, an OIDC
handoff, OS invite registration and physical two-rig capture are outside this
implementation. Issue #6 requires two Windows rigs and the Electron control
defined in the [roadmap](ROADMAP.md). The application integration is ready for
that hardware test once those prerequisites are available; the loopback run
supplies no physical media evidence.
