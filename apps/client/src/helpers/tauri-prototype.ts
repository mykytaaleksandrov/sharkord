const tauriServerOrigin =
  typeof VITE_TAURI_SERVER_ORIGIN === 'string' ? VITE_TAURI_SERVER_ORIGIN : '';

const isTauriPrototype = tauriServerOrigin !== '';

const setTauriWindowTitle = async (title: string) => {
  const { invoke } = await import('@tauri-apps/api/core');

  await invoke<void>('set_window_title', { title });
};

export { isTauriPrototype, setTauriWindowTitle, tauriServerOrigin };
