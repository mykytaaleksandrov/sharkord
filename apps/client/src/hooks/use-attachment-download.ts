import { getUrlFromServer } from '@/helpers/get-file-url';
import { isTauriPrototype } from '@/helpers/tauri-prototype';
import { useCallback, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const useAttachmentDownload = (name: string) => {
  const { t } = useTranslation('common');

  return useCallback(
    async (event: MouseEvent<HTMLAnchorElement>) => {
      if (!isTauriPrototype || event.defaultPrevented) return;

      event.preventDefault();

      try {
        const url = new URL(event.currentTarget.href);

        if (
          url.origin !== getUrlFromServer() ||
          !/^\/public\/[^/]+$/.test(url.pathname)
        ) {
          throw new Error('Invalid attachment URL');
        }

        // fetch the same URL used by previews and let the server check its signature
        const response = await fetch(url, {
          cache: 'no-store',
          redirect: 'error'
        });
        if (!response.ok) throw new Error('Attachment unavailable');

        const file = await response.blob();
        const blobUrl = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = name;
        link.click();

        // WebView2 starts the download asynchronously after the click
        setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
      } catch {
        toast.error(t('failedDownloadFile'));
      }
    },
    [name, t]
  );
};

export { useAttachmentDownload };
