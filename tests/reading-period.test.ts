import { expect, test } from 'vitest';

import type { ReadingPeriod } from '@/api/reading-period';
import { calendarDate, pickerDate, readingDayCount, readingDayWindow, readingWeekWindow, summarizeReadingDays, validateReadingDates } from '@/utils/reading-period';

const period: ReadingPeriod = {
  today: '2026-12-05', start_date: '2026-11-28', end_date: '2026-12-03', top_books: [],
  daily: [
    { date: '2026-11-28', pages_read: 20, session_count: 2, duration_seconds: 25 },
    { date: '2026-11-30', pages_read: 20, session_count: 1, duration_seconds: null },
    { date: '2026-12-02', pages_read: 0, session_count: 1, duration_seconds: null },
  ],
};

test('valida fechas de calendario y acepta un período de un solo día', () => {
  const date = '2026-12-05';
  expect(validateReadingDates({ start_date: date, end_date: date }, date)).toBeNull();
  expect(calendarDate(pickerDate('2024-02-29'))).toBe('2024-02-29');
  expect(readingDayCount({ start_date: '2024-02-28', end_date: '2024-03-01' })).toBe(3);
  for (const invalid of ['', '2026-02-29', '2026-11-31', '2026-12-06', '0000-01-01']) {
    expect(validateReadingDates({ start_date: invalid, end_date: date }, date)).not.toBeNull();
  }
  expect(validateReadingDates({ start_date: date, end_date: '2026-12-06' }, date)).not.toBeNull();
});

test('la línea conserva todos los días, incluso sin páginas ni sesiones', () => {
  const { rows, hasOlder } = readingDayWindow(period, 0);
  expect(rows.map(({ pages }) => pages)).toEqual([20, 0, 20, 0, 0, 0]);
  expect(rows[0].date).toBe(period.start_date);
  expect(rows.at(-1)?.date).toBe(period.end_date);
  expect(hasOlder).toBe(false);
});

test('un rango largo se consulta en ventanas sin saltar días ni semanas', () => {
  const extended = { ...period, start_date: '2026-09-01' };
  const lastDays = readingDayWindow(extended, 0);
  const priorDays = readingDayWindow(extended, 1);
  expect([lastDays.rows.length, lastDays.rows[0].date, lastDays.hasOlder]).toEqual([31, '2026-11-03', true]);
  expect(priorDays.rows.at(-1)?.date).toBe('2026-11-02');
  const lastWeeks = readingWeekWindow(extended, 0);
  const priorWeeks = readingWeekWindow(extended, 1);
  expect([lastWeeks.rows.length, lastWeeks.rows[0].start, lastWeeks.hasOlder]).toEqual([8, '2026-10-12', true]);
  expect(priorWeeks.rows.at(-1)?.end).toBe('2026-10-11');
  expect(priorWeeks.rows[0].start).toBe(extended.start_date);
  expect(priorWeeks.hasOlder).toBe(false);
});

test('las semanas comienzan el lunes y respetan los límites del período', () => {
  expect(readingWeekWindow(period, 0)).toEqual({
    rows: [
      { start: '2026-11-28', end: '2026-11-29', seconds: 25 },
      { start: '2026-11-30', end: '2026-12-03', seconds: null },
    ],
    hasOlder: false,
  });
  expect(readingWeekWindow({ ...period, daily: [] }, 0).rows.map(({ seconds }) => seconds)).toEqual([0, 0]);
});

test('el resumen cuenta sesiones sin avance y conserva la diferencia entre tiempo ausente y registrado', () => {
  expect(summarizeReadingDays(period.daily, 20)).toEqual({ pages: 40, sessions: 4, seconds: 25, goalDays: 2, best: period.daily[1] });
  expect(summarizeReadingDays(period.daily.slice(1), 30).seconds).toBeNull();
  expect(summarizeReadingDays([], 20).best).toBeUndefined();
});
