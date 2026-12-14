import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, logoutRemote, onSessionExpired, post, registerTokenStore, restoreSession, setTokens, TokenResponse } from './api/client';
import { Me } from './api/types';
import { secureTokenStore } from './token-store';

interface SessionValue {
  user: Me | null;
  /** true mientras se intenta recuperar la sesión guardada al abrir la app. */
  restoring: boolean;
  login(email: string, password: string): Promise<void>;
  register(fullName: string, email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  reload(): Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

registerTokenStore(secureTokenStore);

/** Sesión de la app: el refresh token queda guardado de forma segura y se rota al abrir la app. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const reload = useCallback(async () => setUser(await get<Me>('/me')), []);

  useEffect(() => {
    void (async () => {
      try {
        if (await restoreSession()) await reload();
      } catch {
        /* sin red: queda sin sesión hasta ingresar */
      } finally {
        setRestoring(false);
      }
    })();
  }, [reload]);

  const login = useCallback(
    async (email: string, password: string) => {
      setTokens(await post<TokenResponse>('/auth/login', { email: email.trim(), password }));
      await reload();
    },
    [reload],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      await post('/auth/register', { email: email.trim(), password, fullName: fullName.trim() });
      await login(email, password);
    },
    [login],
  );

  const logout = useCallback(async () => {
    await logoutRemote();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, restoring, login, register, logout, reload }), [user, restoring, login, register, logout, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('SessionProvider faltante');
  return v;
}
