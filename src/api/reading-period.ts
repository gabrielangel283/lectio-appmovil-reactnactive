import { useQuery } from '@tanstack/react-query';

import { apiClient } from './client';

export type ReadingPreset = 7 | 30 | 90;
export type ReadingDates = { start_date: string; end_date: string };
export type ReadingPeriodFilter = { days: ReadingPreset } | ReadingDates;

export interface DailyReading {
  date: string;
  pages_read: number;
  session_count: number;
  duration_seconds: number | null;
}

export type ReadingGoalTarget = { effective_date: string; daily_page_goal: number };
export type WeeklyReadingGoalTarget = { effective_date: string; weekly_page_goal: number | null };

export interface ReadingPeriod extends ReadingDates {
  today: string;
  daily: DailyReading[];
  top_books: { user_book_id: number; book_title: string; in_library?: boolean; pages_read: number }[];
  goal_targets: ReadingGoalTarget[];
  weekly_goal_targets?: WeeklyReadingGoalTarget[];
}

export const readingPeriodsKey = (userId: number | undefined) => ['users', userId, 'reading-periods'] as const;

export function useReadingPeriod(userId: number | undefined, filter: ReadingPeriodFilter) {
  return useQuery({
    queryKey: [...readingPeriodsKey(userId), filter],
    enabled: userId !== undefined,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<ReadingPeriod>('/stats/reading-period', { params: filter, signal });
      return data;
    },
  });
}
