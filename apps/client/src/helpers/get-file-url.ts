import type { TFile } from '@sharkord/shared';
import { tauriServerOrigin } from './tauri-prototype';

const getHostFromServer = () => {
  if (tauriServerOrigin) {
    const { host } = new URL(tauriServerOrigin);

    return host;
  }

  if (import.meta.env.MODE === 'development') {
    return 'localhost:4991';
  }

  return window.location.host;
};

const getUrlFromServer = () => {
  if (tauriServerOrigin) return tauriServerOrigin;

  if (import.meta.env.MODE === 'development') {
    return 'http://localhost:4991';
  }

  const host = window.location.host;
  const currentProtocol = window.location.protocol;

  const finalUrl = `${currentProtocol}//${host}`;

  return finalUrl;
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

export { getFileUrl, getHostFromServer, getUrlFromServer, resolveServerUrl };
