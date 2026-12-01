# Desktop migration gates

**Recommended next task.** Build one Windows x64 Tauri 2 feasibility client against the exact production server/UI pair recorded in the [baseline](BASELINE.md). First demonstrate login, chat and a receiver hearing game audio while both users talk. Then spend time on high-resolution measurements. Either of the first two steps can invalidate the proposed architecture cheaply. [Runtime decision](ADR-001-desktop-runtime.md)

## Phase 1 issue sequence

| Issue | Depends on | Proposed smallest change or experiment | Evidence to close |
| --- | --- | --- | --- |
| 1A. Reproduce the control [#3](https://github.com/mykytaaleksandrov/sharkord/issues/3) | Matched revision, Linux lab server with trusted TLS, two Windows rigs | Set up Electron control and no-stream workload. Record known upstream check failures and run CI's Linux checks separately. Capture a short baseline with window and monitor audio. | Versioned run record, permissions, actual receiver sound and frames, process-tree and network counters. A missing control holds the comparative decision. |
| 1B. Local host and trust [#4](https://github.com/mykytaaleksandrov/sharkord/issues/4) | Approved spike, Rust MSVC toolchain, Windows C++ Build Tools/SDK, WebView2 runtime | Add an isolated sibling workspace. Load local Vite assets, configure one HTTPS origin, scope IPC to local content and keep remote plugin bundles out. Use a typed adapter only for supported functions. | Packaged-origin and permission tests demonstrate that remote navigation and server plugin content cannot invoke native commands. Record exact Tauri, Rust, SDK and WebView2 versions. |
| 1C. Client/server pairing [#5](https://github.com/mykytaaleksandrov/sharkord/issues/5) | 1B and a matching production server | Extend existing URL helpers with the selected endpoint, including WS scheme, relative media and upload paths. Use local login. Guard saved tokens by server identity. Preserve server and bridge mismatch behavior. | Two-account chat persists across reconnect, attachment round trip, restricted channel stays private, invalid cert refused, mismatch offers recovery. OIDC-only installations are blocked pending a cookie-bound handoff design. |
| 1D. Browser media in the actual host [#6](https://github.com/mykytaaleksandrov/sharkord/issues/6) | 1A–1C | Reuse the JS Device and transports. Exercise mic, playback, game-window and monitor selection, and OS stop-sharing. Pin identical codec, bitrate and simulcast settings across shells. Check Web Audio/worklet behavior under the packaged CSP. | Two-way voice and a remote peer receives video plus game audio. Verify the call is excluded, sources release, and denied/cancelled capture recovers. If this fails, capture the minimal case before quality tuning. |
| 1E. Feasibility decision [#7](https://github.com/mykytaaleksandrov/sharkord/issues/7) | 1D | Run sustained 1080p60 and 1440p60 games, device changes, interruption and restart. Swap sender/receiver roles. Record actual encoder/decode evidence and game overhead. | Matrix evidence and explicit adopt/retain/re-scope decision. No Phase 2 promotion with a missing core media result. |

The fork tracks the audit in [#1](https://github.com/mykytaaleksandrov/sharkord/issues/1) and the existing Windows baseline failures in [#2](https://github.com/mykytaaleksandrov/sharkord/issues/2). Review the shell, endpoint changes and hardware results separately. Discuss any proposal intended for upstream before opening its pull request against development.

## Risks and open decisions

| Priority | Risk or blocker | Decision and owner of evidence |
| --- | --- | --- |
| Critical | WebView2 can return silent or absent audio, system mix instead of game audio, or a degraded capture while the picker appears successful. Electron loopback itself may include the call. | Media tester isolates game sound and remote speech at receiver, records window and monitor separately. Retain Electron if the required path remains unavailable. |
| Critical | Server client modules could execute with a local webview's native capabilities. | Shell engineer verifies the pre-login, join and plugin refresh paths and enforced packaged CSP before enabling privileged commands. Server-side plugins remain an administrator trust decision. |
| High | Independently updated UI/server, or a changed WebView2 runtime, can turn a restart into a mismatch loop or capture regression. | Release owner pins the prototype pair, records runtime, exercises both skew directions, and keeps Electron available. Decide a wider supported server range only with protocol and integration evidence. |
| High | Remote auth storage, redirects or CORS can break login or send an existing token to a newly selected server. | Client engineer verifies origin selection before storage access, mutation/upload authorization, logout and revocation. Decide external OIDC and OS-protected remember-me storage before supporting shared machines or OIDC-only sites. |
| High | A functioning HTTPS proxy can mask unreachable ICE candidates, shared transport caps, or insufficient SFU egress. | Operator proves direct UDP/TCP media on LAN and routed networks and measures the SFU. Evaluate relay support only if required by observed networks. |
| Medium | Missing Windows shortcut release, device changes, GPU contention, runtime updates and different capture privileges affect gameplay. | Native engineer measures focused, unfocused and real fullscreen games as a standard user. Verify pressed/released behavior and conflicts before promising global PTT. [Tauri global shortcut plugin](https://v2.tauri.app/plugin/global-shortcut/) |
| Medium | Windows baseline checks and artifact licensing need reconciliation before release. | Keep exact failures in the matrix, rerun on canonical Linux CI and Windows separately. Release owner inventories the actual shipped artifacts and notices. |

## Later phases

| Phase | Entry condition | Scope and acceptance |
| --- | --- | --- |
| 2. Desktop MVP [#8](https://github.com/mykytaaleksandrov/sharkord/issues/8) | Measured 1E decision | Finish session restore, invites/OIDC where supported, DMs, attachments, device/volume settings and reconnect. Two clean Windows installs survive restart, logout, server upgrade/skew and rollback. |
| 3. Native desktop services [#9](https://github.com/mykytaaleksandrov/sharkord/issues/9) | Stable MVP and capability model | Tray/startup, notifications, hotkeys with press/release and sleep recovery, diagnostics from existing WebRTC stats. Real fullscreen sessions have no stuck microphone. |
| 4. Quality and performance [#10](https://github.com/mykytaaleksandrov/sharkord/issues/10) | Repeatable paired measurements | Tune the existing profiles/codecs first. Test 5–20 peers and 1–3 publishers. 4K60 is optional. Any Windows Graphics Capture/D3D11, WASAPI process loopback or native encoder experiment needs a demonstrated gap, bounded scope and its own transport decision. |
| 5. Operations and release [#11](https://github.com/mykytaaleksandrov/sharkord/issues/11) | Stable acceptance matrix | Private Linux VM/Compose, restricted registration, TLS and NAT, backup/restore of SQLite and files, privacy-safe diagnostics, dependency notices, independent Windows installer/feed. Verify signed Tauri updates, rejection and rollback. Separately decide Windows Authenticode. [Tauri updater](https://v2.tauri.app/plugin/updater/) |

Phase 0 ends with the audit, check results, test design and proposed runtime decision. Production changes and Phase 1 execution require separate authorization.
