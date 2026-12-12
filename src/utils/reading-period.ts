import type { DailyReading, ReadingDates, ReadingPeriod } from '@/api/reading-period';

const dayMs = 86_400_000;
const lineDays = 31;
const chartWeeks = 8;
const daysPerWeek = 7;
const shortDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const dayIndex = (value: string) => Date.parse(`${value}T00:00:00Z`) / dayMs;
const isoDay = (index: number) => new Date(index * dayMs).toISOString().slice(0, 10);

export const formatShortReadingDate = (date: string) => shortDate.format(dayIndex(date) * dayMs);

export function formatReadingRange(start: string, end: string) {
  const endYear = end.slice(0, 4);
  const lastDay = `${formatShortReadingDate(end)} ${endYear}`;
  if (start === end) return lastDay;
  const startYear = start.slice(0, 4);
  const firstDay = formatShortReadingDate(start);
  return `${firstDay}${startYear === endYear ? '' : ` ${startYear}`} – ${lastDay}`;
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

export function summarizeReadingDays(daily: readonly DailyReading[], goal: number | undefined) {
  const summary = { pages: 0, sessions: 0, seconds: null as number | null, goalDays: 0, best: undefined as DailyReading | undefined };
  for (const day of daily) {
    summary.pages += day.pages_read;
    summary.sessions += day.session_count;
    summary.seconds = addDuration(summary.seconds, day.duration_seconds);
    if (goal && day.pages_read >= goal) summary.goalDays += 1;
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
