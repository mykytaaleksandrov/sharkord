# Phase 1C trusted HTTPS lab

Use a disposable Windows account and lab data. Keep the backend bound to
loopback for a single-machine run. For two machines, use a private DNS name and
a certificate that both machines trust. Replace `127.0.0.1:5543` consistently in
the proxy, server origin allowlist and Tauri build.

## Production backend

Run from the checkout root with Bun 1.4.4, Node.js, Caddy 2 and the
[Tauri prerequisites](../../apps/desktop-tauri/README.md).

```powershell
bun install --frozen-lockfile
$repo = (Get-Location).Path
Push-Location apps/server
bun run build
Pop-Location
$lab = Join-Path $repo 'experiments/phase-1c-repro'
New-Item -ItemType Directory -Path $lab
$env:SHARKORD_DATA_PATH = Join-Path $lab 'e2e-data'
$env:SHARKORD_HOST = '127.0.0.1'
$env:SHARKORD_PORT = '5492'
$env:SHARKORD_ALLOWED_ORIGINS = 'https://tauri.localhost,https://127.0.0.1:5543'
$env:SHARKORD_TRUSTED_PROXIES = '127.0.0.1'
$env:SHARKORD_WEBRTC_ANNOUNCED_ADDRESS = '127.0.0.1'
$env:SHARKORD_WEBRTC_PORT = '5493'
$env:SHARKORD_AUTOUPDATE = 'false'
Push-Location $lab
bun "$repo/packages/e2e/tests/setup/seed-db.ts"
@'
import { Database } from 'bun:sqlite';
const db = new Database('e2e-data/db.sqlite');
db.run("UPDATE settings SET password = 'phase1c-lab', storage_signed_urls_enabled = 1, storage_signed_urls_ttl_seconds = 40, allow_new_users = 0, show_welcome_dialog = 0");
db.run("UPDATE channels SET category_id = (SELECT id FROM categories WHERE name = 'Text Channels'), position = 1 WHERE name = 'Restricted Text'");
db.run("INSERT INTO invites (code, creator_id, max_uses, uses, created_at) VALUES ('phase1c-invite', 1, 5, 0, ?)", [Date.now()]);
db.close();
'@ | Set-Content -Encoding utf8 prepare.ts
bun prepare.ts
& "$repo/apps/server/build/out/sharkord-windows-x64.exe"
```

The seed script replaces `e2e-data` in its working directory. Use it only in the
disposable directory. The accounts are `testowner` and `testuser`, both with
password `password123`. The separate server password is `phase1c-lab`. The seed
includes a client plugin for the CSP and plugin-loading checks.

## HTTPS and WebSocket policy

Save this Caddyfile in the lab directory. Supply `lab.crt` and `lab.key` from
your lab CA or use a certificate for your private DNS host. For the IP example,
the leaf needs IP SAN `127.0.0.1`, Server Authentication EKU and a chain trusted
by the Windows account running WebView2. Verify the chain with
`openssl verify -CAfile ca.crt lab.crt` before importing a disposable root with
`certutil.exe -user -addstore Root ca.crt`. Remove that exact root by
fingerprint with `certutil.exe -user -delstore Root <thumbprint>` when the run
ends. Keep the CA key in the lab and remove it after testing.

```caddyfile
{
	admin 127.0.0.1:5520
	auto_https disable_redirects
	skip_install_trust
}

https://127.0.0.1:5543 {
	bind 127.0.0.1
	tls ./lab.crt ./lab.key

	@foreign_websocket {
		header Upgrade websocket
		not header_regexp Origin ^(https://tauri[.]localhost|https://127[.]0[.]0[.]1:5543)$
	}
	respond @foreign_websocket 403

	reverse_proxy 127.0.0.1:5492
}
```

Run `caddy validate --config Caddyfile --adapter caddyfile` followed by
`caddy run --config Caddyfile --adapter caddyfile` from the lab directory. Caddy
terminates TLS and forwards the normal Sharkord HTTP and WebSocket requests.
Sharkord's HTTP CORS policy handles preflight. The proxy checks WebSocket
origins separately, and Sharkord authenticates the connection and checks
permissions.
[Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

## Packaged test

Build from the checkout root. For ordinary use, run the executable directly
without a DevTools port. For the smoke test, use a disposable account and enable
CDP only for the test processes. The second process uses a fresh WebView2
profile to represent another device on the same Windows machine.

```powershell
$env:SHARKORD_TAURI_SERVER_ORIGIN = 'https://127.0.0.1:5543'
bun apps/desktop-tauri/build.ts
$exe = (Resolve-Path 'apps/desktop-tauri/src-tauri/target/release/sharkord-tauri.exe').Path
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
$owner = Start-Process -FilePath $exe -PassThru
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9334'
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $lab 'peer-profile'
$member = Start-Process -FilePath $exe -PassThru
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:WEBVIEW2_USER_DATA_FOLDER
$env:SHARKORD_PHASE1C_CADDY = (Get-Command caddy).Source
$env:SHARKORD_PHASE1C_CADDYFILE = Join-Path $lab 'Caddyfile'
node packages/e2e/desktop-tauri-smoke.mjs http://127.0.0.1:9333 http://127.0.0.1:9334
```

The smoke driver observes real requests. The browser E2E command
`bun run test:e2e` is a separate development-server regression check. Set the
two Caddy variables to include the reconnect case. The driver reloads only the
disposable proxy and counts message subscriptions on both sockets.

- Reload Caddy with
  `caddy reload --config Caddyfile --adapter caddyfile --address 127.0.0.1:5520 --force`
  while both accounts are in General. Re-enter the server password when
  prompted. Verify a fresh history page and one copy of the next live message.
  Change a test account's password from another session. Verify the old session
  disconnects, its token is rejected on the next handshake, and the account can
  join with its new password.
- Check that pasting the configured server's invite link can register a new
  identity. Try a different origin and verify the form rejects it.
- Download an attachment and compare bytes. Keep its original signed URL in lab
  memory only, wait for its embedded expiry and fetch with browser cache
  disabled. Verify HTTP 403. Delete an attachment and verify its old URL
  returns 404. A user's logout alone does not revoke a signed file URL.
- Build with a second origin or port and check that an identity or profile
  marker from the first origin is absent. Start a new process with the original
  build and check that the identity persists while sign-in is required. For
  invalid TLS, restart the lab proxy with an untrusted lab certificate and
  verify that WebView2 refuses the request.
- Exercise both application version directions with isolated server data.
  Compare the text of the mismatch dialog with the client and server versions.
  Open Electron, add the HTTPS server origin and sign in to the hosted app for
  that server version.
- From a disposable CDP session, check popup and top-level navigation denial,
  try a remote module and observe a CSP violation with `disposition=enforce`,
  and verify no plugin UI appears before login, after join or after toggles. Try
  a general window IPC command and verify the ACL rejects it. Check the bundled
  RNNoise worklet starts and WebView2 denies geolocation. The
  [Phase 1B evidence](https://github.com/mykytaaleksandrov/sharkord/pull/13)
  identifies the original packaged checks.

Close both processes and stop the lab services after verification. Physical
voice and display tests require the two Windows rigs and procedure in the
[test matrix](TEST_MATRIX.md).
