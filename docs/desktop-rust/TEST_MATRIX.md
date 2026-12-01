# Desktop baseline test matrix

**2026-12-01 · Windows x64 · source 95fb761.** PASS and FAIL refer to an observed command or named case. NOT RUN means there is no execution evidence for that case. Browser E2E, worker integration tests and Windows gameplay exercise different parts of the system.

## Executed baseline

Host reported Windows NT build 26300, Node 22.19.0 and Git 2.39.1. Bun was initially absent from PATH. The checks below used Bun 1.4.4 (38afee6c8), frozen dependencies and temporary exports of the tracked source. The working checkout's line-ending conversion was enabled. A second export used `git -c core.autocrlf=false archive HEAD`. Electron binary download was skipped as in CI. Playwright used its downloaded Chromium 158.0.8127.18, CI mode and one worker. An installed WebView2 runtime directory reported 158.0.4370.45. Tauri, Rust/Cargo on PATH, a second Windows peer and an instrumented gameplay session were unavailable for the comparison.

| Check and working directory | Status | Observed result |
| --- | --- | --- |
| `git fsck --connectivity-only` at root | PASS | Git object connectivity check exited 0. HEAD and local origin/development resolved to the recorded SHA. |
| `bun install --frozen-lockfile` at root | PASS | 894 packages installed in each temporary export. Bun reported three blocked postinstall scripts. The worker ran in server tests. |
| `bun run format:check` at root | PASS on LF / FAIL on Windows-converted copy | Clean LF archive exited 0. Initial CRLF export produced widespread Prettier warnings and exited 1. |
| `bun run magic` at root | FAIL | Formatting completed in the disposable copy. Type checking stopped the script, exit 2. Desktop's Linux-only optional dependency @vencord/venmic could not be resolved by TypeScript in system-audio.ts (TS2307 at lines 1 and 30). All other workspace type checks that ran passed. |
| `bun run lint` at root | FAIL | Independent run on the clean LF export exited 1. Server tests assign an unused `_search` in helpers/__tests__/rate-limits.test.ts:16 and routers/__tests__/others.test.ts:1036. |
| Shared, client, desktop portions of root `bun run test` | PASS | Shared 225 passed, 2 skipped. Client 207 passed. Desktop 169 passed. Desktop tests use ELECTRON_OVERRIDE_DIST_PATH and exercise logic without a running interactive shell. |
| Server portion and aggregate `bun run test` | FAIL | In the final LF run, the server reported 2,004 passed, 1 skipped, 2 failed. Migration suite teardown hit EBUSY removing migration-fk-test. Plugin download's symlink fixture hit EPERM creating a symlink. Across all workspaces, 2,605 passed, 3 were skipped and 2 failed. |
| `bun run db:check` in apps/server | PASS | drizzle-kit reported a consistent migration set, exit 0. |
| `bun run build` in apps/server | PASS | Client Vite build, precompression, embeds and cross-compilation completed. Output included Linux x64/arm64, Windows x64, macOS arm64 and release.json. Booting each target was outside this build check. |
| `bun run build` in apps/desktop | PASS | Electron Vite built main, preload and renderer, exit 0. Installer, update and real capture remain untested. |
| `bun run test:e2e` at root | FAIL | 58 Chromium cases discovered. 56 passed, 2 skipped (2.6 min). Global teardown hit EBUSY unlinking e2e-data/db.sqlite. Command exited 1 despite all executed scenario assertions passing. |
| Stock Linux CI, installer/signing/update, Rust checks | NOT RUN | CI definitions inspected. This run used Windows, did not package or publish a release, and the pinned tree contains no Tauri workspace. |

The first unit run used SHARKORD_WEBRTC_ANNOUNCED_ADDRESS=127.0.0.1 to avoid boot-time public IP discovery. That introduced a third failure in the test expecting no environment override. The final run put `announcedAddress=127.0.0.1` under `[webRtc]` in the disposable apps/server/data-test/config.ini instead. The assertion passed and both filesystem failures persisted. Diagnose those independently of future migration changes. The E2E run used its own seeded database and actual local server/client. [Test setup](../../apps/server/src/__tests__/setup.ts) · [Migration fixture](../../apps/server/src/db/__tests__/migrations.test.ts) · [Plugin archive test](../../apps/server/src/helpers/__tests__/downloads.test.ts) · [Playwright configuration](../../packages/e2e/playwright.config.ts) · [Teardown](../../packages/e2e/tests/setup/global.teardown.ts)

## Coverage at the pin

| Existing surface | What it exercises | Evidence still needed |
| --- | --- | --- |
| Server, 75 test files | Seeded in-memory SQLite, HTTP handlers, real tRPC callers, auth and OIDC, roles, messages, files, plugins, voice moderation, runtime and codecs. Worker integration includes a real producer on a plain transport and compatible/incompatible consumer capabilities. | An active peer connection delivering game frames and audio to a second machine. [Voice route tests](../../apps/server/src/routers/__tests__/voice.test.ts) |
| Shared (14 files) and client (28 files) | Bridge version/mismatch logic, shared rules, routing/auto-login helpers, hotkey and media-related logic including quality selection. | Packaged local origin, correct adapter timing, AudioWorklet, actual capture and device lifecycle. [Shared bridge tests](../../packages/shared/src/__tests__/desktop.test.ts) · [Voice helpers](../../apps/client/src/components/voice-provider/__tests__/helpers.test.ts) |
| Desktop, 13 files | URL normalization, server store/controller, deeplinks, source-picker behavior, IPC argument schemas, hotkey conversion, notifications and performance summaries. | OS picker, signed package/update, webview navigation isolation, key events during games. [Desktop tests and code](../../apps/desktop/src/main) |
| Browser E2E, 13 spec files | Connect, multiple sessions, token revocation/auto-login, channels, DMs, threads, pagination/search, plugin and media UI cases. | Electron and Tauri builds, real mic, display, speakers, encoded media, NAT and gaming load. [E2E specs](../../packages/e2e/tests) |

## Windows test protocol

Use two distinct Windows x64 PCs, separate accounts, a private TLS server and consented non-sensitive game content. Record OS build, actual WebView2 or Electron/Chromium runtime, commit, server config, CPU, GPU(s), driver, audio devices, display mode/resolution/refresh, game build/scene/settings and network path. Record settings from both peers, especially codec, bitrate, simulcast, voice processing, selected source and audio output. First use wired LAN with ample bandwidth, then the routed deployment. Use a headset and independently recognizable game sound and speech. A single machine or a fake media source cannot validate receiver playback and voice exclusion.

Use the same repeatable scene and hardware for game alone, Electron and Tauri. Warm up, run each condition at least three times for a comparison, vary order and reverse publishing roles. Capture idle, voice-only, sharing and post-stop samples with the same diagnostic overhead in both shells. Associate each trace with a run ID. Redact identities, tokens, signed URLs, private candidates and unrelated screen content.

| Scenario | Required evidence or provisional target | Phase | Electron / Tauri |
| --- | --- | --- | --- |
| Login, session and release skew | Two users exchange and reload a message. Verify restart, remember-me off/on, logout and revocation. Matched production pair joins. Older/newer server UI or bridge produces the intended recovery state. | 1 | NOT RUN / NOT RUN |
| Origin, files and permission boundaries | From the packaged origin, confirm HTTP preflight, WS join, upload, signed file preview/download/expiry and invite parsing. Confirm an unauthorized account cannot read a private channel or produce there. Invalid certs fail closed. Verify remote content, plugin modules and external navigation cannot obtain privileged IPC. | 1 | NOT RUN / NOT RUN |
| Mic, camera, playback and voice | Two-way speech for 30+ min. Test deny, grant, switch/unplug devices, per-user volume, mute/deafen, concurrent screen audio, end-call indicators. Record glitches, loss, jitter, RTT and device release. Measure acoustic one-way latency separately with a synchronized reference or report it unavailable. | 1 | NOT RUN / NOT RUN |
| Display source and consent | Start from a user gesture, choose window and monitor separately. Test cancel, deny, minimize, close source and stop from the OS, then share again. Observe receiver and release of all local tracks/producers. Test fullscreen and borderless games. | 1 | NOT RUN / NOT RUN |
| Game audio and echo | Play identifiable game sound with mic muted, then unmute while the viewer speaks. At the receiver verify game audio plus independent mic, with no returned remote speech or duplicate sound. Measure A/V drift. Repeat with an unrelated app playing. Document precisely what the chosen source captures. | 1 | NOT RUN / NOT RUN |
| 1080p60 and 1440p60 | 30 min per profile with voice and game audio. Initial requests 8–12 and 12–20 Mbps respectively. Record achieved receiver size, fps over time, freezes, dropped frames and both ends' codec/bitrate. Demonstrate sustained near-60 fps and report distribution and time below target. | 1 | NOT RUN / NOT RUN |
| Game and shell overhead | Compare median game FPS and 1% lows to game alone. Target <5% median FPS reduction. Report process-tree working set, CPU, GPU 3D/video encode/decode, frame times, actual encoder and drift after teardown. | 1 | NOT RUN / NOT RUN |
| Network and recovery | Verify selected candidate path on LAN, routed UDP and TCP fallback. Repeat on a controlled constrained link (e.g. 6 Mbps, +50 ms delay, 1% loss), restore the link, interrupt network and restart server. Record adaptation, time to recovery/rejoin and duplicate/stuck devices. | 1 | NOT RUN / NOT RUN |
| Global shortcuts | Press/release PTT and push-to-mute under focus changes, fullscreen, bind conflict, sleep/resume and a different-integrity game. Log event pairs and final microphone state. Document unsupported Windows Electron global holds separately. | 1 survey, 3 gate | NOT RUN / NOT RUN |
| Load and optional profiles | 5, 10 and 20 clients, 1–3 concurrent publishers. Collect SFU/worker CPU, memory, ingress/egress and receiver loss. Label simulated peers separately. Also exercise 720p30 at 2–4 Mbps and optional 4K60 at 25–40 Mbps with suitable hardware and transport limits. | 4 | NOT RUN / NOT RUN |
| Distribution | Install, upgrade, reject invalid updates, roll back, reauthenticate in Electron. Restore a test server from DB and attachments. Verify installer identity, update origin and data separation. | 2 and 5 | NOT RUN / NOT RUN |

For each run retain requested constraints, actual track settings, sender outbound-rtp, receiver inbound-rtp, codecId mapping and selected candidate-pair stats, sampled at the same interval (e.g. one second). Compute bitrate as eight times the byte delta divided by elapsed seconds. Report median and p95 for frame times, RTT, jitter and resource samples, plus receiver fps distribution and duration at target. Match encoderImplementation when exposed to GPU video-engine counters. Report hardware encode as unknown if attribution is inconclusive. Use whole application process trees for memory with the same working-set definition for both shells. Record end-to-end A/V offset from a visible/audible cue at the receiver. [Existing stats hook](../../apps/client/src/components/voice-provider/hooks/use-transport-stats.ts) · [WebRTC Statistics](https://www.w3.org/TR/webrtc-stats/)

Phase 1 requires a real two-client packaged Windows run. A row can pass only with observed evidence for its stated acceptance criteria. Missing game audio, recurrent capture loss, untrusted native access or missing hardware evidence leaves the shipping choice open. [Phase 1 decision](ROADMAP.md)

Phase 1C records the packaged HTTPS/WSS results and separates loopback from
physical hardware coverage. [Phase 1C report](PHASE-1C-REPORT.md) ·
[Trusted HTTPS lab](PHASE-1C-LAB.md)
