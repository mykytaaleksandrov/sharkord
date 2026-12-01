import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import pkg from './package.json';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isTauri = mode === 'tauri';
  const tauriServerOrigin = isTauri
    ? env.SHARKORD_TAURI_SERVER_ORIGIN
    : undefined;

  if (isTauri && !tauriServerOrigin) {
    throw new Error(
      'Build the Tauri prototype with apps/desktop-tauri/build.ts'
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    build: {
      target: 'esnext',
      // worklet JavaScript must be served as a local asset under the Tauri CSP
      assetsInlineLimit: isTauri ? 0 : undefined
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src')
      }
    },
    define: {
      VITE_APP_VERSION: JSON.stringify(pkg.version),
      VITE_TAURI_SERVER_ORIGIN: JSON.stringify(tauriServerOrigin ?? '')
    },
    server: {
      proxy: {
        '/manifest.json': `http://localhost:${env.SERVER_PORT || 4991}`,
        // sanitizing rewrites message image urls to same-origin paths, which in dev is
        // this vite server rather than the one holding the files
        '/public': `http://localhost:${env.SERVER_PORT || 4991}`
      }
    }
  };
});
