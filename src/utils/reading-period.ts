import type { DailyReading, ReadingDates, ReadingPeriod, WeeklyReadingGoalTarget } from '@/api/reading-period';

const dayMs = 86_400_000;
const lineDays = 31;
const chartWeeks = 8;
const daysPerWeek = 7;
const shortDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthDate = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const pageNumbers = new Intl.NumberFormat('es-PE');

const dayIndex = (value: string) => Date.parse(`${value}T00:00:00Z`) / dayMs;
const isoDay = (index: number) => new Date(index * dayMs).toISOString().slice(0, 10);

export const formatShortReadingDate = (date: string) => shortDate.format(dayIndex(date) * dayMs);

export function readingPages(pages: number): string {
  return pages === 1 ? '1 página' : `${pageNumbers.format(pages)} páginas`;
}

export function formatReadingRange(start: string, end: string) {
  const endYear = end.slice(0, 4);
  const lastDay = `${formatShortReadingDate(end)} ${endYear}`;
  if (start === end) return lastDay;
  const startYear = start.slice(0, 4);
  const firstDay = formatShortReadingDate(start);
  return `${firstDay}${startYear === endYear ? '' : ` ${startYear}`} – ${lastDay}`;
}

export function scheduledWeeklyGoalLabel(goal: WeeklyReadingGoalTarget) {
  const date = formatShortReadingDate(goal.effective_date);
  return goal.weekly_page_goal === null
    ? `La meta se desactivará el ${date}.`
    : `Desde el ${date}, tu meta será de ${readingPages(goal.weekly_page_goal)} por semana.`;
}

export function pickerDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  const result = new Date();
  result.setFullYear(year, month - 1, day);
  result.setHours(12, 0, 0, 0);
  return result;
}

export function calendarDate(date: Date): string {
  return [String(date.getFullYear()).padStart(4, '0'), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function validateReadingDates({ start_date, end_date }: ReadingDates, today: string): string | null {
  for (const day of [start_date, end_date]) {
    const index = dayIndex(day);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000-') || !Number.isFinite(index) || isoDay(index) !== day) {
      return 'Elige dos fechas válidas.';
    }
  }
  if (start_date > end_date) return 'La fecha Desde debe ser anterior o igual a Hasta.';
  if (end_date > today) return 'Elige fechas hasta el día de hoy.';
  return null;
}

function addDuration(a: number | null, b: number | null): number | null {
  return a === null && b === null ? null : (a ?? 0) + (b ?? 0);
}

export function summarizeReadingDays(daily: readonly DailyReading[]) {
  const summary = { pages: 0, sessions: 0, seconds: null as number | null, best: undefined as DailyReading | undefined };
  for (const day of daily) {
    summary.pages += day.pages_read;
    summary.sessions += day.session_count;
    summary.seconds = addDuration(summary.seconds, day.duration_seconds);
    if (day.pages_read > 0 && day.pages_read >= (summary.best?.pages_read ?? 0)) summary.best = day;
  }
  return summary;
}

export function readingDayCount({ start_date, end_date }: ReadingDates) {
  return dayIndex(end_date) - dayIndex(start_date) + 1;
}

export function readingDayWindow(period: ReadingPeriod, offset: number) {
  const start = dayIndex(period.start_date);
  const end = dayIndex(period.end_date) - lineDays * offset;
  const first = Math.max(start, end - lineDays + 1);
  const pages = new Map(period.daily.map((day) => [day.date, day.pages_read]));
  const rows = Array.from({ length: end - first + 1 }, (_, index) => {
    const date = isoDay(first + index);
    return { date, pages: pages.get(date) ?? 0 };
  });
  return { rows, hasOlder: first > start };
}

function monday(index: number): number {
  return index - (new Date(index * dayMs).getUTCDay() + 6) % daysPerWeek;
}

function targetOn<T extends { effective_date: string }>(date: string, targets: readonly T[]) {
  let first = 0;
  let end = targets.length;
  while (first < end) {
    const middle = Math.floor((first + end) / 2);
    if (targets[middle].effective_date <= date) first = middle + 1;
    else end = middle;
  }
  return targets[first - 1];
}

export function summarizeReadingGoals(period: ReadingPeriod) {
  const firstTarget = period.goal_targets?.[0];
  if (!firstTarget || firstTarget.effective_date > period.end_date) return null;

  const start_date = firstTarget.effective_date > period.start_date ? firstTarget.effective_date : period.start_date;
  const days = readingDayCount({ start_date, end_date: period.end_date });
  let reached = 0;
  for (const day of period.daily) {
    const goal = targetOn(day.date, period.goal_targets)?.daily_page_goal;
    if (goal !== undefined && day.pages_read >= goal) reached++;
  }
  return { start_date, days, reached };
}

type ReadingGoalStatus = 'reached' | 'in-progress' | 'below' | 'empty';

export type ReadingGoalDay = {
  date: string;
  pages: number;
  goal: number;
  status: ReadingGoalStatus;
};

function goalStatus(date: string, today: string, pages: number, goal: number): ReadingGoalStatus {
  if (pages >= goal) return 'reached';
  if (date === today) return 'in-progress';
  return pages > 0 ? 'below' : 'empty';
}

function monthIndex(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

function monthStart(index: number) {
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String(index % 12 + 1).padStart(2, '0')}-01`;
}

export function readingGoalMonth(period: ReadingPeriod, startDate: string, offset: number) {
  const index = Math.max(monthIndex(startDate), monthIndex(period.end_date) - offset);
  const start = dayIndex(monthStart(index));
  const first = Math.max(start, dayIndex(startDate));
  const last = Math.min(dayIndex(period.end_date), dayIndex(monthStart(index + 1)) - 1);
  const pages = new Map(period.daily.map((day) => [day.date, day.pages_read]));
  const weeks: (ReadingGoalDay | null)[][] = [];

  for (let week = monday(first); week <= last; week += daysPerWeek) {
    const days = Array.from({ length: daysPerWeek }, (_, column) => {
      const day = week + column;
      if (day < first || day > last) return null;

      const date = isoDay(day);
      const goal = targetOn(date, period.goal_targets)?.daily_page_goal;
      if (goal === undefined) return null;
      const pagesRead = pages.get(date) ?? 0;
      return { date, pages: pagesRead, goal, status: goalStatus(date, period.today, pagesRead, goal) };
    });
    weeks.push(days);
  }

  return { label: monthDate.format(start * dayMs), weeks, hasOlder: index > monthIndex(startDate) };
}

export function weeklyGoalHistory(period: ReadingPeriod) {
  const targets = period.weekly_goal_targets ?? [];
  const firstGoal = targets.find((target) => target.weekly_page_goal !== null);
  if (!firstGoal) return [];

  const rangeStart = dayIndex(period.start_date);
  const firstMonday = monday(rangeStart + daysPerWeek - 1);
  const firstWeek = Math.max(firstMonday, dayIndex(firstGoal.effective_date));
  const lastWeek = Math.min(
    monday(dayIndex(period.end_date) - (daysPerWeek - 1)),
    monday(dayIndex(period.today)) - daysPerWeek,
  );
  if (firstWeek > lastWeek) return [];

  const pagesByWeek = new Map<number, number>();
  for (const day of period.daily) {
    const week = monday(dayIndex(day.date));
    if (week >= firstWeek && week <= lastWeek) {
      pagesByWeek.set(week, (pagesByWeek.get(week) ?? 0) + day.pages_read);
    }
  }

  const history = [];
  for (let week = lastWeek; week >= firstWeek; week -= daysPerWeek) {
    const start = isoDay(week);
    const goal = targetOn(start, targets)?.weekly_page_goal;
    if (goal == null) continue;
    const pages = pagesByWeek.get(week) ?? 0;
    history.push({ start, end: isoDay(week + daysPerWeek - 1), pages, goal, reached: pages >= goal });
  }
  return history;
}

export function readingWeekWindow(period: ReadingPeriod, offset: number) {
  const start = dayIndex(period.start_date);
  const end = dayIndex(period.end_date);
  const windowEnd = monday(end) - daysPerWeek * chartWeeks * offset;
  const firstWeek = Math.max(monday(start), windowEnd - daysPerWeek * (chartWeeks - 1));
  const daily = new Map(period.daily.map((day) => [day.date, day]));
  const rows = [];
  for (let week = firstWeek; week <= windowEnd; week += daysPerWeek) {
    const first = Math.max(start, week);
    const last = Math.min(end, week + daysPerWeek - 1);
    let seconds: number | null = null;
    let sessions = 0;
    for (let index = first; index <= last; index++) {
      const activity = daily.get(isoDay(index));
      if (activity) {
        seconds = addDuration(seconds, activity.duration_seconds);
        sessions += activity.session_count;
      }
    }
    rows.push({ start: isoDay(first), end: isoDay(last), seconds: sessions === 0 ? 0 : seconds });
  }
  return { rows, hasOlder: firstWeek > monday(start) };
}
