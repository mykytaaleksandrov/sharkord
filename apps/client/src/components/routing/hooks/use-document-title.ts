import {
  useIsConnected,
  useServerName,
  useTotalUnreadCount
} from '@/features/server/hooks';
import {
  isTauriPrototype,
  setTauriWindowTitle
} from '@/helpers/tauri-prototype';
import { useEffect } from 'react';
import { getDocumentTitle } from '../helpers';

const useDocumentTitle = () => {
  const isConnected = useIsConnected();
  const serverName = useServerName();
  const unreadCount = useTotalUnreadCount();

  useEffect(() => {
    const title = getDocumentTitle(isConnected, serverName, unreadCount);
    document.title = title;

    if (isTauriPrototype) {
      setTauriWindowTitle(title).catch((error: unknown) => {
        console.error('Could not update the Tauri window title:', error);
      });
    }
  }, [isConnected, serverName, unreadCount]);
};

export { useDocumentTitle };
