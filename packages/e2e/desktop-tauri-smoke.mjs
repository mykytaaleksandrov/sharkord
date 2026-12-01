import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';

const origin = process.env.SHARKORD_TAURI_SERVER_ORIGIN;
const [ownerEndpoint, memberEndpoint] = process.argv.slice(2);
assert(
  origin && ownerEndpoint && memberEndpoint,
  'Pass the two WebView2 CDP endpoints and set SHARKORD_TAURI_SERVER_ORIGIN'
);

const browsers = [];

const attach = async (endpoint) => {
  const browser = await chromium.connectOverCDP(endpoint, {
    isLocal: true,
    noDefaults: true
  });
  browsers.push(browser);
  const [context] = browser.contexts();
  const [page] = context.pages();
  page.setDefaultTimeout(8000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  return { page, cdp };
};

const login = async (page, identity, password = 'password123') => {
  await page.getByTestId('connect-identity-input').fill(identity);
  await page.getByTestId('connect-password-input').fill(password);
  await page.getByTestId('connect-button').click();
};

const join = async (page, password = 'phase1c-lab') => {
  const dialog = page.getByRole('alertdialog', { name: 'Enter the password' });
  await dialog.locator('input[type=password]').fill(password);
  await dialog.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.getByTestId('server-view')).toBeVisible();
  await expect(dialog).toBeHidden();
};

const openChannel = async (page, name) => {
  const channel = page
    .getByTestId('channel-item')
    .getByText(name, { exact: true });
  await expect(async () => {
    await channel.click({ force: true, timeout: 1000 });
    await expect(
      page.getByTestId('message-compose-editor').first()
    ).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 8000 });
};

const send = async (page, value) => {
  const editor = page.getByTestId('message-compose-editor').first();
  await editor.click();
  await editor.press('ControlOrMeta+A');
  await editor.press('Backspace');
  await editor.pressSequentially(value);
  await expect(editor).toHaveText(value);
  await expect
    .poll(async () => {
      await editor.press('Enter');
      return await editor.innerText();
    })
    .not.toContain(value);
};

const message = (page, value) =>
  page.getByTestId('message-item').filter({ hasText: value });

try {
  const [owner, member] = await Promise.all([
    attach(ownerEndpoint),
    attach(memberEndpoint)
  ]);
  const { page, cdp } = owner;
  const socketOrigins = [];
  const subscriptions = new Map();
  const pluginRequests = [];
  const uploadPreflights = [];
  cdp.on('Network.webSocketWillSendHandshakeRequest', ({ request }) => {
    socketOrigins.push(request.headers.Origin);
  });
  cdp.on('Network.webSocketFrameSent', ({ requestId, response }) => {
    if (
      response.opcode !== 1 ||
      response.payloadData === 'PING' ||
      response.payloadData === 'PONG'
    )
      return;
    const frame = JSON.parse(response.payloadData);
    const operations = Array.isArray(frame) ? frame : [frame];
    for (const operation of operations) {
      if (
        operation.method === 'subscription' &&
        operation.params?.path === 'messages.onNew'
      ) {
        subscriptions.set(requestId, (subscriptions.get(requestId) ?? 0) + 1);
      }
    }
  });
  cdp.on('Network.requestWillBeSent', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/plugin-')) pluginRequests.push(url.pathname);
    if (url.pathname === '/upload' && request.method === 'OPTIONS') {
      uploadPreflights.push(request.headers);
    }
  });

  const infoPromise = page.waitForResponse(`${origin}/info`);
  const entry = await page.reload({ waitUntil: 'domcontentloaded' });
  const info = await infoPromise;
  assert(info.ok());
  const httpOrigin = await info.request().headerValue('origin');
  assert.equal(httpOrigin, 'https://tauri.localhost');
  assert.equal(
    await info.headerValue('access-control-allow-origin'),
    httpOrigin
  );
  assert.match(
    await entry.headerValue('content-security-policy'),
    /script-src 'self'/
  );
  assert.equal(new URL(page.url()).origin, httpOrigin);
  await member.page.reload({ waitUntil: 'domcontentloaded' });

  await login(page, 'testowner', 'invalid-password');
  await expect(
    page.getByText('Invalid credentials', { exact: true })
  ).toBeVisible();
  await login(page, 'testowner');
  await join(page);
  await login(member.page, 'testuser');
  await join(member.page);
  assert.deepEqual(socketOrigins, [httpOrigin]);
  console.log(
    'Trusted /info and WSS Origins, invalid credentials and two password joins passed'
  );

  await expect(
    page
      .getByTestId('channel-item')
      .getByText('Restricted Text', { exact: true })
  ).toBeVisible();
  await expect(
    member.page
      .getByTestId('channel-item')
      .getByText('Restricted Text', { exact: true })
  ).toHaveCount(0);
  await Promise.all([
    openChannel(page, 'General'),
    openChannel(member.page, 'General')
  ]);
  await expect(message(page, 'Test message')).toHaveCount(1);
  const id = Date.now();
  const ownerMessage = `Phase 1C owner ${id}`;
  const memberMessage = `Phase 1C member ${id}`;
  await send(page, ownerMessage);
  await expect(message(member.page, ownerMessage)).toHaveCount(1);
  await send(member.page, memberMessage);
  await expect(message(page, memberMessage)).toHaveCount(1);
  console.log(
    'Channel visibility, history and bidirectional realtime chat passed'
  );

  const caddy = process.env.SHARKORD_PHASE1C_CADDY;
  const config = process.env.SHARKORD_PHASE1C_CADDYFILE;
  if (caddy && config) {
    execFileSync(
      caddy,
      [
        'reload',
        '--config',
        config,
        '--adapter',
        'caddyfile',
        '--address',
        '127.0.0.1:5520',
        '--force'
      ],
      { cwd: dirname(config) }
    );
    await Promise.all([join(page), join(member.page)]);
    await expect(message(page, memberMessage)).toHaveCount(1);
    const afterReconnect = `Phase 1C after reconnect ${id}`;
    await send(member.page, afterReconnect);
    await expect(message(page, afterReconnect)).toHaveCount(1);
    assert.deepEqual(socketOrigins, [httpOrigin, httpOrigin]);
    assert.deepEqual([...subscriptions.values()], [1, 1]);
    console.log(
      'Caddy reload closed the socket; fresh join, history and one subscription per socket passed'
    );
  }

  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBTsAAAAASUVORK5CYII=',
    'base64'
  );
  const name = `Phase-1C-${id}.png`;
  const uploadPromise = page.waitForResponse(
    (response) =>
      response.url() === `${origin}/upload` &&
      response.request().method() === 'POST'
  );
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name, mimeType: 'image/png', buffer: image });
  const upload = await uploadPromise;
  assert(upload.ok(), `Upload returned ${upload.status()}`);
  const authorization = await upload.request().headerValue('authorization');
  assert(
    authorization?.startsWith('Bearer '),
    'Upload omitted bearer authentication'
  );
  assert.equal(await upload.request().headerValue('x-file-name'), name);
  assert.equal(await upload.request().headerValue('x-file-type'), 'image/png');
  assert(uploadPreflights.length > 0, 'Expected a WebView2 upload preflight');
  await send(page, `Phase 1C attachment ${id}`);
  const fileMessage = message(page, `Phase 1C attachment ${id}`);
  const attachment = fileMessage.getByRole('link', { name, exact: false });
  await expect(attachment).toBeVisible();
  await expect(fileMessage.locator('img').first()).toHaveJSProperty(
    'naturalWidth',
    1
  );
  const signedUrl = new URL(await attachment.getAttribute('href'));
  assert.equal(signedUrl.origin, origin);
  assert(signedUrl.searchParams.has('accessToken'));
  assert(signedUrl.searchParams.has('expires'));
  await cdp.send('Page.enable');
  const downloadPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('WebView2 download did not complete')),
      8000
    );
    let download;
    cdp.once('Page.downloadWillBegin', (event) => {
      download = event;
    });
    cdp.on('Page.downloadProgress', (event) => {
      if (
        !download ||
        event.guid !== download.guid ||
        event.state === 'inProgress'
      )
        return;
      clearTimeout(timeout);
      resolve({ download, progress: event });
    });
  });
  await attachment.click();
  const { download, progress } = await downloadPromise;
  assert.equal(download.suggestedFilename, name);
  assert.match(download.url, /^blob:https:\/\/tauri\.localhost\//);
  assert.equal(progress.state, 'completed');
  assert(progress.receivedBytes > 0);
  console.log(
    'HTTPS upload, signed preview and local WebView2 download completed'
  );

  const csp = await page.evaluate(async (serverOrigin) => {
    const violation = new Promise((resolve) => {
      document.addEventListener(
        'securitypolicyviolation',
        (event) => {
          if (event.effectiveDirective.startsWith('script-src'))
            resolve(event.disposition);
        },
        { once: true }
      );
      setTimeout(() => resolve(null), 3000);
    });
    const script = document.createElement('script');
    script.type = 'module';
    script.src = `${serverOrigin}/plugin-bundle/e2e-plugin/client/index.js`;
    document.head.appendChild(script);
    return violation;
  }, origin);
  assert.equal(csp, 'enforce');
  assert(!pluginRequests.some((path) => path === '/plugin-components'));
  const localUrl = page.url();
  await page.goto(`${origin}/`, { timeout: 3000 }).catch(() => {});
  assert.equal(page.url(), localUrl);
  console.log(
    'Packaged script CSP, disabled plugin discovery and navigation passed'
  );

  await page.getByTestId('server-menu-trigger').click();
  await page.getByTestId('server-menu-disconnect').click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Disconnect', exact: true })
    .click();
  await expect(page.getByTestId('connect-form')).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('connect-form')).toBeVisible();
  assert.equal(
    await page.evaluate(() => sessionStorage.getItem('sharkord-token')),
    null
  );
  assert.equal(
    await page.evaluate(() =>
      localStorage.getItem('sharkord-auto-login-token')
    ),
    null
  );
  console.log('Logout, reload and absence of persisted Tauri tokens passed');
} finally {
  await Promise.all(browsers.map((browser) => browser.close()));
}
