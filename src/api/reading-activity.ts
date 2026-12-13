import { useQuery } from '@tanstack/react-query';

import { apiClient } from './client';

interface RecentReadingSession {
  id: number;
  user_book_id: number;
  book_title: string;
  session_date: string;
  pages_read: number;
  duration_seconds: number | null;
}

export interface ReadingActivity {
  today: string;
  pages_today: number;
  daily_page_goal: number;
  pages_last_7_days: number;
  sessions_last_7_days: number;
  seconds_last_7_days: number;
  recent_sessions: RecentReadingSession[];
}

export const readingActivityKey = (userId: number | undefined) => ['users', userId, 'reading-activity'] as const;

export function useReadingActivity(userId: number | undefined) {
  return useQuery({
    queryKey: readingActivityKey(userId),
    enabled: userId !== undefined,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<ReadingActivity>('/stats/reading-activity', { signal });
      return data;
    },
  });
}
