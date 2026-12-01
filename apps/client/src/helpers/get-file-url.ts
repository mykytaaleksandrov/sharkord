import type { TFile } from '@sharkord/shared';
import { tauriServerOrigin } from './tauri-prototype';

const getUrlFromServer = () => {
  if (tauriServerOrigin) return tauriServerOrigin;

  if (import.meta.env.MODE === 'development') {
    return 'http://localhost:4991';
  }

  return window.location.origin;
};

const getWebSocketUrl = () => {
  const server = getUrlFromServer();
  const url = new URL(server);

  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';

  return url.origin;
};

const getFileUrl = (file: TFile | undefined | null) => {
  if (!file) return '';

  const url = getUrlFromServer();

  let baseUrl = `${url}/public/${encodeURIComponent(file.name)}`;

  if (file._accessToken) {
    baseUrl += `?accessToken=${file._accessToken}`;

    if (file._accessTokenExpiresAt) {
      baseUrl += `&expires=${file._accessTokenExpiresAt}`;
    }
  }

  return baseUrl;
};

const resolveServerUrl = (url: string) => {
  if (!url.startsWith('/')) return url;

  return `${getUrlFromServer()}${url}`;
};

export { getFileUrl, getUrlFromServer, getWebSocketUrl, resolveServerUrl };
