import { UploadHeaders } from '@sharkord/shared';
import { describe, expect, test } from 'bun:test';
import { testsBaseUrl } from '../../__tests__/setup';
import { config } from '../../config';
import { SERVER_VERSION } from '../../utils/env';

describe('/healthz', () => {
  test('should return 200 status', async () => {
    const response = await fetch(`${testsBaseUrl}/healthz`);

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data).toHaveProperty('status', 'ok');
    expect(data).toHaveProperty('timestamp');
  });
});

describe('security and cors headers', () => {
  test('sets nosniff on every response', async () => {
    const response = await fetch(`${testsBaseUrl}/healthz`);

    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  test('sets nosniff on served files too', async () => {
    const response = await fetch(`${testsBaseUrl}/public/does-not-exist.txt`);

    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  // set at the dispatcher rather than per route, so the cases below are the three shapes a
  // response can take: a handler that succeeded, one that answered 404, and one that threw
  test('sets the server version on every response', async () => {
    const response = await fetch(`${testsBaseUrl}/healthz`);

    expect(response.headers.get('X-Sharkord-Version')).toBe(SERVER_VERSION);
  });

  test('sets the server version on a not found response', async () => {
    const response = await fetch(`${testsBaseUrl}/public/does-not-exist.txt`);

    expect(response.status).toBe(404);
    expect(response.headers.get('X-Sharkord-Version')).toBe(SERVER_VERSION);
  });

  test('sets the server version on a failed request', async () => {
    const response = await fetch(`${testsBaseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identity: '', password: '' })
    });

    expect(response.status).toBe(400);
    expect(response.headers.get('X-Sharkord-Version')).toBe(SERVER_VERSION);
  });

  test('allows any origin with the default config', async () => {
    const response = await fetch(`${testsBaseUrl}/healthz`, {
      headers: { Origin: 'https://somewhere.example' }
    });

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  test('allows bearer uploads from the configured WebView2 origin', async () => {
    const origin = 'https://tauri.localhost';
    const originalOrigins = config.server.allowedOrigins;
    config.server.allowedOrigins = [origin];

    try {
      const options = {
        method: 'OPTIONS',
        headers: {
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': [
            'authorization',
            'content-type',
            UploadHeaders.ORIGINAL_NAME,
            UploadHeaders.TYPE,
            UploadHeaders.PURPOSE
          ].join(',')
        }
      };
      const url = `${testsBaseUrl}/upload`;
      const [allowed, denied] = await Promise.all([
        fetch(url, {
          ...options,
          headers: { ...options.headers, Origin: origin }
        }),
        fetch(url, {
          ...options,
          headers: { ...options.headers, Origin: 'https://unexpected.example' }
        })
      ]);

      expect(allowed.status).toBe(204);
      expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(origin);
      expect(allowed.headers.get('Access-Control-Allow-Headers')).toContain(
        'Authorization'
      );
      expect(allowed.headers.get('Access-Control-Allow-Methods')).toContain(
        'POST'
      );
      expect(allowed.headers.get('Vary')).toContain('Origin');
      expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(denied.headers.get('Vary')).toContain('Origin');
    } finally {
      config.server.allowedOrigins = originalOrigins;
    }
  });
});
