import { createHash } from 'node:crypto';

export const getTauriBuildConfig = (input: string | undefined) => {
  // keep CSP source expressions literal: reject paths, wildcards, and delimiters
  const match = input?.match(/^https:\/\/[a-z\d.-]+(?::\d{1,5})?\/?$/i);

  if (!match || match[0] !== input) {
    throw new Error('SHARKORD_TAURI_SERVER_ORIGIN must be one HTTPS origin');
  }

  const url = new URL(input);
  const { hostname, origin } = url;

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.localhost.') ||
    hostname === 'localhost.' ||
    !/^[a-z\d](?:[a-z\d.-]*[a-z\d])?$/i.test(hostname)
  ) {
    throw new Error(
      'Use a trusted HTTPS lab host outside the localhost domain'
    );
  }

  url.protocol = 'wss:';
  const socketOrigin = url.origin;
  const hash = createHash('sha256');
  hash.update(origin);
  const profile = hash.digest('hex');

  return {
    origin,
    config: {
      identifier: `com.sharkord.tauri-prototype.${profile}`,
      app: {
        security: {
          csp: {
            'connect-src': `'self' ipc: https://ipc.localhost ${origin} ${socketOrigin}`,
            'img-src': `'self' data: blob: ${origin}`,
            'media-src': `'self' blob: ${origin}`
          }
        }
      }
    }
  };
};
