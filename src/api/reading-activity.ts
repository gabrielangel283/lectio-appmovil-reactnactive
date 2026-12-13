import { useQuery } from '@tanstack/react-query';

import { apiClient } from './client';
import type { ReadingGoalTarget, WeeklyReadingGoalTarget } from './reading-period';

interface RecentReadingSession {
  id: number;
  user_book_id: number;
  book_title: string;
  in_library?: boolean;
  session_date: string;
  pages_read: number;
  duration_seconds: number | null;
}

export interface WeeklyReadingGoalSettings {
  week_start: string;
  week_end: string;
  current_goal: WeeklyReadingGoalTarget | null;
  previous_goal: WeeklyReadingGoalTarget | null;
  scheduled_goal: WeeklyReadingGoalTarget | null;
}

export interface WeeklyReadingGoalActivity extends WeeklyReadingGoalSettings {
  pages_read: number;
}

export interface ReadingActivity {
  today: string;
  pages_today: number;
  daily_page_goal: number;
  daily_goal_effective_date?: string;
  previous_daily_goal?: ReadingGoalTarget | null;
  weekly_goal?: WeeklyReadingGoalActivity;
  pages_last_7_days: number;
  sessions_last_7_days: number;
  seconds_last_7_days: number;
  recent_sessions: RecentReadingSession[];
}

export const readingActivityKey = (userId: number | undefined) => ['users', userId, 'reading-activity'] as const;

export async function saveWeeklyReadingGoal(weeklyPageGoal: number | null, token: string) {
  const { data } = await apiClient.put<WeeklyReadingGoalSettings>(
    '/users/me/weekly-reading-goal', { weekly_page_goal: weeklyPageGoal },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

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
