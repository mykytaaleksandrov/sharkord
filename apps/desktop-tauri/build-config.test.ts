import { describe, expect, test } from 'bun:test';
import { getTauriBuildConfig } from './build-config';

describe('Tauri build config', () => {
  test('scopes network access to the normalized HTTPS and WSS endpoints', () => {
    const { origin, config } = getTauriBuildConfig('https://LAB.example:8443/');

    expect(origin).toBe('https://lab.example:8443');
    expect(config.app.security.csp).toEqual({
      'connect-src':
        "'self' ipc: https://ipc.localhost https://lab.example:8443 wss://lab.example:8443",
      'img-src': "'self' data: blob: https://lab.example:8443",
      'media-src': "'self' blob: https://lab.example:8443"
    });
  });

  test('keeps storage separate when the configured origin changes', () => {
    const normal = getTauriBuildConfig('https://lab.example');
    const equivalent = getTauriBuildConfig('https://LAB.example:443/');
    const otherPort = getTauriBuildConfig('https://lab.example:8443');

    expect(normal.config.identifier).toBe(equivalent.config.identifier);
    expect(normal.config.identifier).not.toBe(otherPort.config.identifier);
  });

  test('rejects inputs that would broaden the scope or collide with the shell', () => {
    for (const input of [
      undefined,
      'http://lab.example',
      'https://*.example',
      'https://user@lab.example',
      'https://lab.example/path',
      'https://lab.example/?query',
      'https://lab.example/#fragment',
      'https://lab.example?x; script-src https:',
      'https://lab.example\n',
      'https://tauri.localhost',
      'https://ipc.localhost.'
    ]) {
      expect(() => getTauriBuildConfig(input)).toThrow();
    }
  });
});
