import { describe, expect, it } from 'vitest';

import {
  elapsedReadingMs, formatReadingDuration, hasPomodoroEnded, parseReadingEndPage, parseReadingStartPage,
  pauseOrResumeReadingTimer, type ReadingDraft, readingNotificationSnapshot, restoreReadingDraft, sessionSeconds, stopReadingTimer,
} from '../src/utils/reading-timer';

const initialDraft: ReadingDraft = {
  id: 'cf1d6dfb-0297-4f6f-98a8-c1ec6b168dd7',
  book: { id: 5, title: 'Un libro', totalPages: 120 },
  mode: 'free',
  startPage: 20,
  elapsedMs: 0,
  runningSince: 1000,
  finished: false,
  submittedPage: null,
};

describe('reading timer', () => {
  it('stops a free session without adding paused time or time spent entering the final page', () => {
    const paused = pauseOrResumeReadingTimer(initialDraft, 11_000);
    expect(elapsedReadingMs(paused, 40_000)).toBe(10_000);
    const resumed = pauseOrResumeReadingTimer(paused, 40_000);
    const stopped = stopReadingTimer(resumed, 55_000);
    expect(stopped.finished).toBe(true);
    expect(elapsedReadingMs(stopped, 120_000)).toBe(25_000);
    expect(sessionSeconds(stopped.elapsedMs)).toBe(25);
  });

  it('restores a Pomodoro after closing the app and limits the elapsed time to 25 minutes', () => {
    const started = { ...initialDraft, mode: 'pomodoro', elapsedMs: 5_000 } as const;
    const restored = restoreReadingDraft(JSON.stringify(started))!;
    expect(restored).toEqual(started);
    expect(hasPomodoroEnded(restored, 1_495_999)).toBe(false);
    expect(hasPomodoroEnded(restored, 1_496_000)).toBe(true);
    const stopped = stopReadingTimer(restored, 2_100_000);
    expect(elapsedReadingMs(stopped, 2_200_000)).toBe(1_500_000);

    const pending = { ...stopped, submittedPage: 35 };
    expect(restoreReadingDraft(JSON.stringify(pending))).toEqual(pending);
  });

  it('allows a manual stop before a Pomodoro expires, including during a pause', () => {
    const paused = pauseOrResumeReadingTimer({ ...initialDraft, mode: 'pomodoro' }, 16_000);
    expect(hasPomodoroEnded(paused, 2_100_000)).toBe(false);
    expect(sessionSeconds(stopReadingTimer(paused, 2_100_000).elapsedMs)).toBe(15);
    expect(sessionSeconds(20)).toBe(1);
  });

  it('requires at least one page of progress using whole page offsets', () => {
    expect(parseReadingStartPage('0', 120)).toBe(0);
    expect(parseReadingStartPage('119', 120)).toBe(119);
    expect(parseReadingStartPage('120', 120)).toBeNull();
    expect(parseReadingEndPage(' 21 ', 20, 120)).toBe(21);
    expect(parseReadingEndPage('120', 119, 120)).toBe(120);
    for (const page of ['', '19', '20', '121', '21.5', '2e1', '-20']) {
      expect(parseReadingEndPage(page, 20, 120)).toBeNull();
    }
    expect(formatReadingDuration(2.5 * 3600)).toBe('2 h 30 min');
  });

  it('keeps the native stopwatch reference stable and freezes its clock on pause', () => {
    expect(readingNotificationSnapshot(initialDraft, 50_000)).toEqual({
      draftId: initialDraft.id, countdown: false, whenMs: 1000, pausedClock: null,
    });
    const paused = pauseOrResumeReadingTimer(initialDraft, 11_000);
    expect(readingNotificationSnapshot(paused, 70_000)?.pausedClock).toBe('00:10');
    const resumed = pauseOrResumeReadingTimer(paused, 80_000);
    expect(readingNotificationSnapshot(resumed, 90_000)?.whenMs).toBe(70_000);
    expect(readingNotificationSnapshot(stopReadingTimer(resumed, 90_000), 100_000)).toBeNull();
  });

  it('uses the Pomodoro deadline for countdowns and clears an expired notification', () => {
    const pomodoro: ReadingDraft = { ...initialDraft, mode: 'pomodoro' };
    expect(readingNotificationSnapshot(pomodoro, 16_000)).toEqual({
      draftId: pomodoro.id, countdown: true, whenMs: 1_501_000, pausedClock: null,
    });
    const paused = pauseOrResumeReadingTimer(pomodoro, 16_000);
    expect(readingNotificationSnapshot(paused, 2_000_000)?.pausedClock).toBe('24:45');
    const resumed = pauseOrResumeReadingTimer(paused, 2_000_000);
    expect(readingNotificationSnapshot(resumed, 2_015_000)?.whenMs).toBe(3_485_000);
    expect(readingNotificationSnapshot(resumed, 3_485_000)).toBeNull();
    expect(readingNotificationSnapshot(null, 3_485_000)).toBeNull();
  });
});
