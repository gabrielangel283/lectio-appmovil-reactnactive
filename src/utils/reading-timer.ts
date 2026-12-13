import { z } from 'zod';

export const POMODORO_MS = 25 * 60_000;

export const timerBookSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  totalPages: z.number().int().positive(),
});

const readingDraftSchema = z.object({
  id: z.uuid(),
  book: timerBookSchema,
  mode: z.enum(['free', 'pomodoro']),
  startPage: z.number().int().nonnegative(),
  elapsedMs: z.number().int().nonnegative(),
  runningSince: z.number().int().nonnegative().nullable(),
  finished: z.boolean(),
  submittedPage: z.number().int().nonnegative().nullable(),
});

export type TimerBook = z.infer<typeof timerBookSchema>;
export type ReadingDraft = z.infer<typeof readingDraftSchema>;
export type TimerMode = ReadingDraft['mode'];

export function restoreReadingDraft(raw: string | null): ReadingDraft | null {
  if (!raw) return null;
  try {
    const result = readingDraftSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function parsePage(value: string, min: number, max: number): number | null {
  const input = value.trim();
  if (!/^\d+$/.test(input)) return null;
  const page = Number(input);
  return page >= min && page <= max ? page : null;
}

export function parseReadingStartPage(value: string, totalPages: number) {
  return parsePage(value, 0, totalPages - 1);
}

export function parseReadingEndPage(value: string, startPage: number, totalPages: number) {
  return parsePage(value, startPage + 1, totalPages);
}

export function elapsedReadingMs(draft: ReadingDraft, now: number): number {
  const elapsed = draft.elapsedMs + (draft.runningSince === null ? 0 : Math.max(0, now - draft.runningSince));
  return draft.mode === 'pomodoro' ? Math.min(elapsed, POMODORO_MS) : elapsed;
}

export function stopReadingTimer(draft: ReadingDraft, now: number): ReadingDraft {
  return { ...draft, elapsedMs: elapsedReadingMs(draft, now), runningSince: null, finished: true };
}

export function pauseOrResumeReadingTimer(draft: ReadingDraft, now: number): ReadingDraft {
  if (draft.runningSince === null) return { ...draft, runningSince: now };
  return { ...draft, runningSince: null, elapsedMs: elapsedReadingMs(draft, now) };
}

export function hasPomodoroEnded(draft: ReadingDraft, now: number): boolean {
  return draft.mode === 'pomodoro' && !draft.finished && elapsedReadingMs(draft, now) >= POMODORO_MS;
}

export function sessionSeconds(elapsedMs: number): number {
  return Math.max(1, Math.floor(elapsedMs / 1000));
}

export function formatReadingClock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const parts = hours ? [hours, minutes, seconds % 60] : [minutes, seconds % 60];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

export function readingNotificationSnapshot(draft: ReadingDraft | null, now: number) {
  if (!draft || draft.finished) return null;
  const countdown = draft.mode === 'pomodoro';
  const elapsed = elapsedReadingMs(draft, now);
  const remaining = POMODORO_MS - elapsed;
  if (countdown && remaining <= 0) return null;

  const paused = draft.runningSince === null;
  const seconds = countdown ? Math.ceil(remaining / 1000) : Math.floor(elapsed / 1000);
  return {
    draftId: draft.id,
    countdown,
    whenMs: paused ? 0 : countdown ? now + remaining : now - elapsed,
    pausedClock: paused ? formatReadingClock(seconds) : null,
  };
}

export function formatReadingDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`, remainder && `${remainder} s`]
    .filter(Boolean).join(' ') || '0 min';
}
