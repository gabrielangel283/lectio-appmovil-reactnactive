import { useQuery } from '@tanstack/react-query';

import { apiClient } from './client';

export interface NewReadingSession {
  user_book_id: number;
  start_page: number;
  end_page: number;
  duration_seconds: number;
  client_session_id: string;
}

export interface ReadingSession {
  id: number;
  user_book_id: number;
  start_page: number;
  end_page: number;
  pages_read: number;
  duration_seconds: number | null;
  duration_minutes: number | null;
  session_date: string;
}

export interface ReadingSummary {
  pages_per_hour: number | null;
  pages_remaining: number;
  estimated_hours_remaining: number | null;
  recommended_pomodoro_pages: number | null;
}

export const readingSessionsKey = (userId: number, userBookId: number) =>
  ['users', userId, 'reading-sessions', userBookId] as const;

export function useReadingHistory(userId: number, userBookId: number) {
  return useQuery({
    queryKey: [...readingSessionsKey(userId, userBookId), 'history'],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<ReadingSession[]>(`/sessions/${userBookId}`, { signal });
      return data;
    },
  });
}

export function useReadingSummary(userId: number, userBookId: number) {
  return useQuery({
    queryKey: [...readingSessionsKey(userId, userBookId), 'summary'],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<ReadingSummary>(`/sessions/${userBookId}/summary`, { signal });
      return data;
    },
  });
}

export async function recordReadingSession(session: NewReadingSession, token: string, signal: AbortSignal) {
  const { data } = await apiClient.post<ReadingSession>('/sessions/', session, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  return data;
}
