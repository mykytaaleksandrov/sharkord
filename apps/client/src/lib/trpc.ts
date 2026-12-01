import { resetApp } from '@/features/app/actions';
import { resetDialogs } from '@/features/dialogs/actions';
import { resetServerScreens } from '@/features/server-screens/actions';
import {
  cancelReconnect,
  reconnectToServer,
  resetServerState,
  setDisconnectInfo,
  stopServerSubscriptions
} from '@/features/server/actions';
import { SoundType } from '@/features/server/types';
import { getWebSocketUrl } from '@/helpers/get-file-url';
import { suppressOidcAutoRedirect } from '@/helpers/oidc';
import { playSound } from '@/helpers/sounds';
import {
  getSessionStorageItem,
  LocalStorageKey,
  removeLocalStorageItem,
  removeSessionStorageItem,
  SessionStorageKey
} from '@/helpers/storage';
import { pushVoiceDebugEvent } from '@/helpers/voice-debug';
import {
  DisconnectCode,
  type AppRouter,
  type TConnectionParams
} from '@sharkord/shared';
import { createTRPCProxyClient, createWSClient, wsLink } from '@trpc/client';
import type { inferRouterOutputs } from '@trpc/server';

let wsClient: ReturnType<typeof createWSClient> | null = null;
let trpc: ReturnType<typeof createTRPCProxyClient<AppRouter>> | null = null;
let isCleaningUp = false;

// Firefox fires WebSocket onClose during page refresh; Chrome does not. When navigating away,
// we must not clear auto-login localStorage or it will be lost on refresh in Firefox.
let isNavigatingAway = false;
window.addEventListener('beforeunload', () => {
  isNavigatingAway = true;
});

const isTerminalClose = (code: number) =>
  code === DisconnectCode.KICKED || code === DisconnectCode.BANNED;

const initializeTRPC = () => {
  const url = getWebSocketUrl();
  const client = createWSClient({
    url,
    onOpen: () => {
      pushVoiceDebugEvent('ws', 'websocket open', { url });
    },
    onError: (event) => {
      pushVoiceDebugEvent('error', 'websocket error', { type: event?.type });
    },
    // @ts-expect-error - the onclose type is not correct in trpc
    onClose: (cause?: CloseEvent) => {
      const info = {
        code: cause?.code ?? DisconnectCode.UNEXPECTED,
        reason: cause?.reason ?? '',
        wasClean: cause?.wasClean ?? false,
        time: new Date()
      };

      // recorded before the early return: a close during teardown or navigation is still
      // the thing that ended an active call
      pushVoiceDebugEvent('ws', 'websocket closed', {
        ...info,
        isNavigatingAway,
        isCleaningUp
      });

      if (client !== wsClient || isNavigatingAway || isCleaningUp) return;

      if (isTerminalClose(info.code)) {
        cleanup();
        setDisconnectInfo(info);

        if (!info.wasClean) {
          playSound(SoundType.SERVER_DISCONNECTED);
        }

        return;
      }

      stopServerSubscriptions();
      closeClient();
      reconnectToServer(info);
    },
    connectionParams: async (): Promise<TConnectionParams> => {
      return {
        token:
          client === wsClient
            ? getSessionStorageItem(SessionStorageKey.TOKEN) || ''
            : ''
      };
    },
    keepAlive: {
      enabled: true,
      intervalMs: 30_000,
      pongTimeoutMs: 5_000
    }
  });

  wsClient = client;
  trpc = createTRPCProxyClient<AppRouter>({
    links: [wsLink({ client })]
  });

  return trpc;
};

const connectToTRPC = () => trpc ?? initializeTRPC();

const getTRPCClient = () => {
  if (!trpc) {
    throw new Error('TRPC client is not initialized');
  }

  return trpc;
};

const closeClient = () => {
  const client = wsClient;
  wsClient = null;
  trpc = null;

  const closing = client?.close();
  closing?.catch((error: unknown) => {
    pushVoiceDebugEvent('error', 'websocket close failed', {
      error: String(error)
    });
  });
};

const isCurrentTRPCClient = (client: typeof trpc) => client === trpc;

const cleanup = () => {
  if (isCleaningUp) {
    return;
  }

  isCleaningUp = true;

  cancelReconnect();
  stopServerSubscriptions();
  closeClient();

  // cleanup can be called due to various reasons (manual disconnect, connection error, auto-login failure, etc).
  // so we remove any persisted auto-login token to prevent auto-login loops.
  // skip this when navigating away (refresh/close) - Firefox fires onClose during refresh, Chrome does not
  if (!isNavigatingAway) {
    removeLocalStorageItem(LocalStorageKey.AUTO_LOGIN_TOKEN);

    // same reasoning, for a server that redirects straight to its identity provider
    suppressOidcAutoRedirect();
  }

  resetServerScreens();
  resetServerState();
  resetDialogs();
  resetApp();

  removeSessionStorageItem(SessionStorageKey.TOKEN);

  // this should help Firefox users who report that auto login is not consistent
  setTimeout(() => {
    isCleaningUp = false;
  }, 100);
};

export type TRouterOutputs = inferRouterOutputs<AppRouter>;

export {
  cleanup,
  connectToTRPC,
  getTRPCClient,
  isCurrentTRPCClient,
  type AppRouter
};
