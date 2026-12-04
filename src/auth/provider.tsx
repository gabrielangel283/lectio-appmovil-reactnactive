import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { authenticate, logout, type LoginCredentials, type User, validateSession } from '@/api/auth';
import { queryClient } from '@/api/query-client';

import { getAccessToken, removeAccessToken, saveAccessToken, subscribeToSession } from './token-store';

type AuthContextValue = {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (credentials: LoginCredentials) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    let sessionChanged = false;
    const controller = new AbortController();
    const unsubscribe = subscribeToSession((nextToken) => {
      sessionChanged = true;
      if (!disposed) {
        setToken(nextToken);
        setUser(null);
      }
    });

    async function restoreSession() {
      try {
        const savedToken = await getAccessToken();
        if (disposed) return;
        const savedUser = savedToken ? await validateSession(savedToken, controller.signal) : null;
        if (!disposed && !sessionChanged) {
          setToken(savedToken);
          setUser(savedUser);
        }
      } catch {
        // No mostrar interfaces privadas si la sesión no se pudo verificar.
        if (!disposed && !sessionChanged) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!disposed) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => {
      disposed = true;
      unsubscribe();
      controller.abort();
    };
  }, []);

  const signIn = useCallback(async (credentials: LoginCredentials) => {
    const session = await authenticate(credentials);
    queryClient.clear();
    await saveAccessToken(session.access_token);
    setUser(session.user);
  }, []);

  const signOut = useCallback(async () => {
    const sessionToken = await getAccessToken();
    if (sessionToken) await logout(sessionToken);
    // Una respuesta tardía no debe cerrar una sesión nueva.
    if (await getAccessToken() !== sessionToken) return;
    try {
      await removeAccessToken();
    } finally {
      queryClient.clear();
    }
  }, []);

  const value = useMemo(() => ({
    user, isAuthenticated: Boolean(token && user), isLoading, signIn, signOut,
  }), [user, token, isLoading, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
