import { isTauriPrototype, tauriServerOrigin } from '@/helpers/tauri-prototype';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@sharkord/ui';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { TDialogBaseProps } from '../types';

type TServerUpdatedDialogProps = TDialogBaseProps & { serverVersion: string };

const ServerUpdatedDialog = memo(
  ({ isOpen, serverVersion }: TServerUpdatedDialogProps) => {
    const { t } = useTranslation(['dialogs', 'connect']);

    const handleRefresh = useCallback(() => {
      window.location.reload();
    }, []);

    return (
      <AlertDialog open={isOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isTauriPrototype
                ? t('connect:tauriVersionMismatch', {
                    clientVersion: VITE_APP_VERSION,
                    serverVersion
                  })
                : t('serverUpdatedTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isTauriPrototype
                ? t('connect:tauriFallback', { server: tauriServerOrigin })
                : t('serverUpdatedMsg')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!isTauriPrototype && (
            <AlertDialogFooter>
              <AlertDialogAction onClick={handleRefresh}>
                {t('serverUpdatedRefresh')}
              </AlertDialogAction>
            </AlertDialogFooter>
          )}
        </AlertDialogContent>
      </AlertDialog>
    );
  }
);

export { ServerUpdatedDialog };
