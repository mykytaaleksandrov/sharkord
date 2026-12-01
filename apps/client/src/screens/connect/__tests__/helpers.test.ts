import { describe, expect, test } from 'bun:test';
import { parseInvite } from '../helpers';

const origin = 'https://sharkord.example:8443';

describe('parseInvite', () => {
  test('accepts an optional code or a link for the configured server', () => {
    expect(parseInvite(' ', origin)).toBeUndefined();
    expect(parseInvite(' Phase1C ', origin)).toBe('Phase1C');
    expect(parseInvite(`${origin}/?invite=Phase%2D1C`, origin)).toBe(
      'Phase-1C'
    );
  });

  test.each([
    'http://sharkord.example:8443/?invite=abc',
    'https://sharkord.example/?invite=abc',
    'https://sharkord.example.evil:8443/?invite=abc',
    'https://sharkord.example:8443@other.example/?invite=abc',
    'https://user@sharkord.example:8443/?invite=abc',
    'https://sharkord.example:8443/path?invite=abc',
    'https://sharkord.example:8443/?invite=',
    '//sharkord.example:8443/?invite=abc'
  ])('rejects %s', (link) => {
    expect(() => parseInvite(link, origin)).toThrow();
  });
});
