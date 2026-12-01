import { fileURLToPath } from 'node:url';
import { getTauriBuildConfig } from './build-config';

const { origin, config } = getTauriBuildConfig(
  process.env.SHARKORD_TAURI_SERVER_ORIGIN
);

const client = fileURLToPath(new URL('../client/', import.meta.url));
const native = fileURLToPath(new URL('./src-tauri/', import.meta.url));

const frontend = Bun.spawnSync(
  [
    process.execPath,
    'run',
    'build',
    '--mode',
    'tauri',
    '--outDir',
    '../desktop-tauri/dist',
    '--emptyOutDir'
  ],
  {
    cwd: client,
    env: { ...process.env, SHARKORD_TAURI_SERVER_ORIGIN: origin },
    stdout: 'inherit',
    stderr: 'inherit'
  }
);

if (frontend.exitCode !== 0) process.exit(frontend.exitCode);

const shell = Bun.spawnSync(
  ['cargo', 'build', '--release', '--locked', '--features', 'custom-protocol'],
  {
    cwd: native,
    env: {
      ...process.env,
      SHARKORD_TAURI_SERVER_ORIGIN: origin,
      TAURI_CONFIG: JSON.stringify(config)
    },
    stdout: 'inherit',
    stderr: 'inherit'
  }
);

process.exit(shell.exitCode);
