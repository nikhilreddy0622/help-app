/**
 * React Query setup for slow, sleeping or missing connections.
 * - Saved data: the cache is persisted to AsyncStorage (24h max) and restored on start, so screens
 *   paint instantly and refresh quietly in the background. Cleared on sign-out / session expiry.
 * - networkMode 'always': a request that can't reach the server ends as an error (never a silent
 *   "paused" state that renders nothing). Screens show saved data, or the shared ErrorState.
 * - Retries: network/5xx errors twice with backoff, never 4xx.
 * - Foreground (AppState) and reconnect (NetInfo + failed requests) refetch only stale/failed data.
 */
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, focusManager, type Query } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { ApiError, HEALTH_URL, setWriteHandler } from './api';
import { isConnected, netStatus, setDeviceOnline, setServerReachable } from './netStatus';

const DAY = 24 * 60 * 60_000;
/** Bump when cached shapes change so old saved data is discarded. */
const CACHE_VERSION = 'v2'; // v2: work card fields (helpId, workingRules, voice, recommendations)

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'always',
      staleTime: 30_000,
      gcTime: DAY, // must be >= persister maxAge, or restored data is dropped
      retry: (count, e) => (e instanceof ApiError && e.status >= 400 && e.status < 500 ? false : count < 2),
      retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
      refetchOnWindowFocus: true, // driven by AppState below; only refetches stale queries
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always', retry: false },
  },
});

/**
 * Keep the work card live: any change to my professional profile (status, hours, prices, photo, voice…)
 * refreshes the card on Home, My page and the public page right away, wherever the change was made.
 */
setWriteHandler((_method, path) => {
  if (path.startsWith('/providers/me') || path.startsWith('/subscriptions') || path.startsWith('/users/me')) {
    void queryClient.invalidateQueries({ queryKey: ['my-provider'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['provider'] });
  } else if (/^\/providers\/[^/]+\/recommend/.test(path)) {
    void queryClient.invalidateQueries({ queryKey: ['provider'] });
    void queryClient.invalidateQueries({ queryKey: ['my-provider'] });
  }
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'help.query-cache', throttleTime: 1000 });

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: DAY,
  buster: CACHE_VERSION,
  dehydrateOptions: {
    // Only successful data; skip one-off keys that are meaningless after a restart.
    shouldDehydrateQuery: (q: Query) => q.state.status === 'success' && !['eligibility', 'preview'].includes(String(q.queryKey[0])),
  },
};

/** Wipe memory + saved cache (sign-out, session expired). */
export async function clearQueryCache() {
  queryClient.clear();
  try { await persister.removeClient(); } catch { /* ignore */ }
}

/** Reload what failed or went stale while we were disconnected. */
function refetchAfterReconnect() {
  queryClient.refetchQueries({ type: 'active', predicate: (q) => q.state.status === 'error' || q.isStale() }, { cancelRefetch: false });
}

async function pingServer(): Promise<boolean> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const r = await fetch(HEALTH_URL, { signal: ctrl.signal });
    setServerReachable(true);
    return r.ok;
  } catch {
    setServerReachable(false);
    return false;
  } finally { clearTimeout(t); }
}

let started = false;
/** Call once at app start. */
export function startConnectivity() {
  if (started) return;
  started = true;

  // Device connectivity -> store.
  NetInfo.addEventListener((s) => {
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    setDeviceOnline(online);
  });

  // Back online (device or server) -> reload failed/stale screens.
  netStatus.subscribe((s, prev) => { if (isConnected(s) && !isConnected(prev)) refetchAfterReconnect(); });

  // While disconnected, re-check every 12s so recovery is noticed quickly.
  setInterval(() => {
    const s = netStatus.get();
    if (!isConnected(s) && AppState.currentState === 'active') {
      if (!s.deviceOnline) NetInfo.refresh().catch(() => undefined);
      else pingServer();
    }
  }, 12_000);

  // Foreground: refresh stale data (focusManager) and re-check the connection right away.
  if (Platform.OS !== 'web') {
    focusManager.setEventListener((setFocused) => {
      const sub = AppState.addEventListener('change', (st) => {
        setFocused(st === 'active');
        if (st === 'active' && !isConnected()) { NetInfo.refresh().catch(() => undefined); pingServer(); }
      });
      return () => sub.remove();
    });
  }
}
