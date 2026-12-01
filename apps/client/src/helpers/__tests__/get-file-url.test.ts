import type { TFile } from '@sharkord/shared';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { getFileUrl, getWebSocketUrl, resolveServerUrl } from '../get-file-url';

const getFile = (name: string, accessToken?: string): TFile =>
  ({
    name,
    _accessToken: accessToken,
    _accessTokenExpiresAt: accessToken ? 1700000000000 : undefined
  }) as TFile;

describe('getFileUrl', () => {
  beforeAll(() => {
    globalThis.window = {
      location: { origin: 'https://chat.example.com:8443' }
    } as never;
  });

  afterAll(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  test('should return an empty string without a file', () => {
    expect(getFileUrl(undefined)).toBe('');
  });

  test('should encode a non ascii name', () => {
    const url = new URL(getFileUrl(getFile('Отчёт за март.png')));

    expect(decodeURIComponent(url.pathname)).toBe('/public/Отчёт за март.png');
  });

  test.each(['foto#1.png', 'que?.png', 'a&b=c.png', '100%.png'])(
    'should keep %s inside the path',
    (name) => {
      const url = new URL(getFileUrl(getFile(name)));

      expect(decodeURIComponent(url.pathname)).toBe(`/public/${name}`);
      expect(url.hash).toBe('');
      expect(url.search).toBe('');
    }
  );

  test('should append the access token and its expiry', () => {
    const url = new URL(getFileUrl(getFile('foto#1.png', 'abc123')));

    expect(url.searchParams.get('accessToken')).toBe('abc123');
    expect(url.searchParams.get('expires')).toBe('1700000000000');
  });

  test('resolves server-relative media and derives the socket from the same origin', () => {
    expect(resolveServerUrl('/media-proxy?value=1')).toBe(
      'https://chat.example.com:8443/media-proxy?value=1'
    );
    expect(getWebSocketUrl()).toBe('wss://chat.example.com:8443');
  });
});
