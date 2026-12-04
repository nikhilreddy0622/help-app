import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import type { AuthTokens, Me } from '@help/types';
import { api, isNetworkError, kv, onSignedOut, setKv, tokenStore } from './api';
import { registerPushIfGranted } from './push';
import { clearQueryCache } from './query';
import { isConnected, netStatus } from './netStatus';

const ME_KEY = 'help.me';
const saveMe = (m: Me | null) => setKv(ME_KEY, m ? JSON.stringify(m) : null);
async function loadMe(): Promise<Me | null> {
  try { const raw = await kv(ME_KEY); return raw ? (JSON.parse(raw) as Me) : null; } catch { return null; }
}

export type Mode = 'customer' | 'provider';
interface Session {
  ready: boolean;
  me: Me | null;
  mode: Mode;
  signedIn: boolean;
  signIn: (tokens: AuthTokens, me: Me) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
  setMe: (me: Me) => void;
  switchMode: (m: Mode) => Promise<void>;
  /** Returns true when signed in; otherwise routes to the welcome screen. */
  requireAuth: () => boolean;
}
const Ctx = createContext<Session | null>(null);
export const useSession = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('SessionProvider missing');
  return v;
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMeState] = useState<Me | null>(null);
  const [mode, setModeState] = useState<Mode>('customer');
  const router = useRouter();
  const setMe = useCallback((m: Me) => { setMeState(m); saveMe(m); }, []);

  const clear = useCallback(() => {
    setMeState(null);
    setModeState('customer');
    saveMe(null);
    clearQueryCache();
  }, []);

  useEffect(() => {
    onSignedOut(() => clear());
    (async () => {
      const savedMode = await kv('help.mode');
      const t = await tokenStore.get();
      if (!t) { setReady(true); return; }
      const applyMode = (m: Me) => { if (savedMode === 'provider' && m.hasProviderProfile) setModeState('provider'); };
      // Saved profile: open instantly (even offline / server asleep) and verify in the background.
      const cached = await loadMe();
      if (cached) { setMeState(cached); applyMode(cached); setReady(true); }
      try {
        const m = await api.auth.me();
        setMe(m);
        if (!cached) applyMode(m);
        registerPushIfGranted();
      } catch (e) {
        // Network trouble keeps the saved session; a real auth failure already ran onSignedOut via the client.
        if (!isNetworkError(e) && !cached) setMeState(null);
      }
      setReady(true);
    })();
  }, [clear, setMe]);

  // Connection came back: refresh the profile (it may have been restored from the device).
  useEffect(() => netStatus.subscribe((s, prev) => {
    if (isConnected(s) && !isConnected(prev)) tokenStore.get().then((t) => t && api.auth.me().then(setMe)).catch(() => undefined);
  }), [setMe]);

  const signIn = useCallback(async (tokens: AuthTokens, m: Me) => {
    await clearQueryCache(); // never carry another account's saved data
    await tokenStore.set(tokens);
    setMe(m);
    registerPushIfGranted();
  }, [setMe]);

  const signOut = useCallback(async () => {
    try { await api.auth.logout(); } catch { /* ignore */ }
    await tokenStore.set(null);
    await setKv('help.mode', null);
    clear();
    router.replace('/');
  }, [clear, router]);

  const refreshMe = useCallback(async () => {
    try { setMe(await api.auth.me()); } catch { /* ignore */ }
  }, [setMe]);

  const switchMode = useCallback(async (m: Mode) => {
    setModeState(m);
    await setKv('help.mode', m);
    router.replace('/');
  }, [router]);

  const requireAuth = useCallback(() => {
    if (me) return true;
    router.push('/auth/welcome');
    return false;
  }, [me, router]);

  const value = useMemo<Session>(() => ({
    ready, me, mode, signedIn: !!me, signIn, signOut, refreshMe, setMe, switchMode, requireAuth,
  }), [ready, me, mode, signIn, signOut, refreshMe, setMe, switchMode, requireAuth]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
