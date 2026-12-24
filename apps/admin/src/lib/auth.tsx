import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { AdminMe } from '@help/api-client';
import { api, onSignedOut, tokenStorage } from './api';

interface AuthState { admin: AdminMe | null; loading: boolean; /** Returns a challenge id when a code was emailed; finish with verify(). */
  login(email: string, password: string): Promise<string | null>; verify(challengeId: string, code: string): Promise<void>; refresh(a: AdminMe): void; logout(): void }
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminMe | null>(null);
  const [loading, setLoading] = useState<boolean>(!!tokenStorage.get());
  const nav = useNavigate();
  const qc = useQueryClient();

  const clear = () => { tokenStorage.set(null); setAdmin(null); qc.clear(); nav('/login', { replace: true }); };

  const logout = () => {
    // End the session on the server too; the request reads the token before it is cleared.
    void api.admin.logout().catch(() => undefined);
    clear();
  };

  useEffect(() => { onSignedOut(clear); /* eslint-disable-next-line */ }, []);
  useEffect(() => {
    if (!tokenStorage.get()) return;
    api.admin.me().then(setAdmin).catch(() => tokenStorage.set(null)).finally(() => setLoading(false));
  }, []);

  const enter = (r: { accessToken: string; admin: AdminMe }) => { tokenStorage.set(r.accessToken); setAdmin(r.admin); };
  const login = async (email: string, password: string) => {
    const r = await api.admin.login(email, password);
    if ('twoFactorRequired' in r) return r.challengeId;
    enter(r);
    return null;
  };
  const verify = async (challengeId: string, code: string) => enter(await api.admin.verifyLogin(challengeId, code));

  return <Ctx.Provider value={{ admin, loading, login, verify, refresh: setAdmin, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('AuthProvider missing');
  return c;
}
