import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, UNAUTHORIZED_EVENT, type User } from './api.ts';
import { S, type Key, type Pair } from './i18n/strings.ts';

type Lang = 'hi' | 'en';

interface SessionValue {
  user: User | null;
  ready: boolean;
  /** The server could not be reached, so we don't know whether we're logged in. */
  offline: boolean;
  reconnect: () => void;
  lang: Lang;
  role: 'student' | 'pro';
  setUser: (u: User | null) => void;
  setGuestLang: (l: Lang) => void;
  updateMe: (patch: Partial<Pick<User, 'name' | 'role' | 'lang'>> & { onboarded?: true }) => Promise<void>;
  logout: () => Promise<void>;
  /** UI string by key, with {var} interpolation. */
  t: (key: Key, vars?: Record<string, string | number>) => string;
  /** Pick from an inline [Hinglish, English] pair. */
  p: (pair: Pair) => string;
}

const Ctx = createContext<SessionValue | null>(null);
const LANG_KEY = 'samay.lang';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [guestLang, setGuestLangState] = useState<Lang>(() => (localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'hi'));

  const connect = useCallback(() => {
    setReady(false);
    api<{ user: User }>('/me')
      .then((r) => { setUser(r.user); setOffline(false); })
      // Only a 401 means "logged out". Anything else means the server can't be reached,
      // and a logged-in user must not be shown the Login screen for that.
      .catch((err) => { setUser(null); setOffline(!(err instanceof ApiError && err.status === 401)); })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    connect();
    const onUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [connect]);

  // Try again by itself when the device comes back online.
  useEffect(() => {
    if (!offline) return;
    window.addEventListener('online', connect);
    return () => window.removeEventListener('online', connect);
  }, [offline, connect]);

  const lang: Lang = user?.lang ?? guestLang;
  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'hi-Latn';
    localStorage.setItem(LANG_KEY, lang);
    // Keep the device language in step with the account, so Login after logout matches.
    setGuestLangState(lang);
  }, [lang]);

  const setGuestLang = useCallback((l: Lang) => setGuestLangState(l), []);

  const updateMe = useCallback(async (patch: Parameters<SessionValue['updateMe']>[0]) => {
    const r = await api<{ user: User }>('/me', 'PATCH', patch);
    setUser(r.user);
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', 'POST').catch(() => undefined);
    setUser(null);
    window.location.hash = '';
  }, []);

  const value = useMemo<SessionValue>(() => {
    const i = lang === 'en' ? 1 : 0;
    return {
      user,
      ready,
      offline,
      reconnect: connect,
      lang,
      role: user?.role ?? 'student',
      setUser,
      setGuestLang,
      updateMe,
      logout,
      t: (key, vars) => {
        let s = S[key][i];
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
        return s;
      },
      p: (pair) => pair[i]
    };
  }, [user, ready, offline, connect, lang, setGuestLang, updateMe, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
