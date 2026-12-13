import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  authenticate,
  authenticateGitHub,
  authenticateGoogle,
  type GitHubCredentials,
  type LoginCredentials,
  type LoginResponse,
  logout,
  saveReadingGoal,
  type User,
  validateSession,
} from '@/api/auth';
import { ApiError } from '@/api/errors';
import { queryClient } from '@/api/query-client';
import { readingActivityKey, saveWeeklyReadingGoal, type ReadingActivity } from '@/api/reading-activity';
import { readingPeriodsKey } from '@/api/reading-period';

import { getAccessToken, removeAccessToken, saveAccessToken, subscribeToSession } from './token-store';

type AuthContextValue = {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (credentials: LoginCredentials) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signInWithGitHub: (credentials: GitHubCredentials) => Promise<void>;
  changeReadingGoal: (dailyPageGoal: number) => Promise<void>;
  changeWeeklyReadingGoal: (weeklyPageGoal: number | null) => Promise<void>;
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

  const saveSession = useCallback(async (session: LoginResponse) => {
    queryClient.clear();
    await saveAccessToken(session.access_token);
    setUser(session.user);
  }, []);

  const signIn = useCallback(async (credentials: LoginCredentials) => {
    await saveSession(await authenticate(credentials));
  }, [saveSession]);

  const signInWithGoogle = useCallback(async (idToken: string) => {
    await saveSession(await authenticateGoogle(idToken));
  }, [saveSession]);

  const signInWithGitHub = useCallback(async (credentials: GitHubCredentials) => {
    await saveSession(await authenticateGitHub(credentials));
  }, [saveSession]);

  const userId = user?.id;
  const changeReadingGoal = useCallback(async (dailyPageGoal: number) => {
    if (!token || userId === undefined || await getAccessToken() !== token) {
      throw new ApiError('Inicia sesión nuevamente para cambiar tu meta.', 'UNAUTHORIZED', 401);
    }

    const goal = await saveReadingGoal(dailyPageGoal, token);
    if (await getAccessToken() !== token) return;

    setUser((current) => current?.id === userId ? { ...current, daily_page_goal: goal } : current);
    queryClient.setQueryData<ReadingActivity>(readingActivityKey(userId), (current) =>
      current && { ...current, daily_page_goal: goal });
    void queryClient.invalidateQueries({ queryKey: readingPeriodsKey(userId) });
    await queryClient.invalidateQueries({ queryKey: readingActivityKey(userId) });
  }, [token, userId]);

  const changeWeeklyReadingGoal = useCallback(async (weeklyPageGoal: number | null) => {
    if (!token || userId === undefined || await getAccessToken() !== token) {
      throw new ApiError('Inicia sesión nuevamente para cambiar tu meta.', 'UNAUTHORIZED', 401);
    }

    const settings = await saveWeeklyReadingGoal(weeklyPageGoal, token);
    if (await getAccessToken() !== token) return;
    queryClient.setQueryData<ReadingActivity>(readingActivityKey(userId), (current) => {
      if (!current?.weekly_goal || current.weekly_goal.week_start !== settings.week_start) return current;
      return { ...current, weekly_goal: { ...settings, pages_read: current.weekly_goal.pages_read } };
    });
    void queryClient.invalidateQueries({ queryKey: readingActivityKey(userId) });
    void queryClient.invalidateQueries({ queryKey: readingPeriodsKey(userId) });
  }, [token, userId]);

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
    user, isAuthenticated: Boolean(token && user), isLoading, signIn, signInWithGoogle, signInWithGitHub,
    changeReadingGoal, changeWeeklyReadingGoal, signOut,
  }), [user, token, isLoading, signIn, signInWithGoogle, signInWithGitHub, changeReadingGoal, changeWeeklyReadingGoal, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
