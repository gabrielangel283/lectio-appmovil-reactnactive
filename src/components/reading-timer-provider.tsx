import { useQueryClient } from '@tanstack/react-query';
import { uuid } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { clearReadingNotification, readingNotification, requestReadingNotificationPermission } from '../../modules/lectio-reading-notification';
import { ApiError, getApiErrorMessage, type UserBook } from '@/api';
import { readingActivityKey } from '@/api/reading-activity';
import { readingPeriodsKey } from '@/api/reading-period';
import { readingSessionsKey, recordReadingSession } from '@/api/sessions';
import { useBooksForUser, userBooksKey } from '@/api/user';
import { getAccessToken, subscribeToSession } from '@/auth/token-store';
import { ReadingTimerModal } from '@/components/reading-timer-modal';
import {
  elapsedReadingMs, hasPomodoroEnded, pauseOrResumeReadingTimer, POMODORO_MS,
  type ReadingDraft, readingNotificationSnapshot, restoreReadingDraft, sessionSeconds, stopReadingTimer, type TimerBook, type TimerMode,
} from '@/utils/reading-timer';

type TimerSetup = TimerBook & { currentPage: number };

const ReadingTimerContext = createContext<{
  activeBookId: number | undefined;
  ready: boolean;
  loadFailed: boolean;
  retryLoad: () => void;
  openTimer: (entry: UserBook) => void;
} | null>(null);

function draftKey(userId: number) {
  return `reading_timer.${userId}`;
}

const pendingDraftWrites = new Map<number, Promise<void>>();

async function loadDraft(userId: number) {
  await pendingDraftWrites.get(userId);
  const key = draftKey(userId);
  const raw = Platform.OS === 'web' ? sessionStorage.getItem(key) : await SecureStore.getItemAsync(key);
  return restoreReadingDraft(raw);
}

async function storeDraft(userId: number, draft: ReadingDraft | null) {
  const key = draftKey(userId);
  if (Platform.OS === 'web') {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } else if (draft) {
    await SecureStore.setItemAsync(key, JSON.stringify(draft));
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

function queueDraftWrite(userId: number, next: ReadingDraft | null) {
  const previous = pendingDraftWrites.get(userId) ?? Promise.resolve();
  const write = previous.then(() => storeDraft(userId, next));
  const settled = write.catch(() => {});
  pendingDraftWrites.set(userId, settled);
  void settled.then(() => {
    if (pendingDraftWrites.get(userId) === settled) pendingDraftWrites.delete(userId);
  });
  return write;
}

const draftWriteError = 'No se pudo guardar el borrador en este dispositivo.';

export function ReadingTimerProvider({ userId, children }: PropsWithChildren<{ userId: number }>) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ReadingDraft | null>(null);
  const currentDraft = useRef<ReadingDraft | null>(null);
  const request = useRef<AbortController | null>(null);
  const [setup, setSetup] = useState<TimerSetup | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notificationsBlocked, setNotificationsBlocked] = useState(false);
  const notificationSessionActive = useRef(false);
  const activeBookId = draft?.book.id ?? setup?.id;
  const { data: books } = useBooksForUser(activeBookId === undefined ? undefined : userId);
  const latestTotalPages = books?.find((entry) => entry.id === activeBookId)?.book.total_pages;

  const setCurrentDraft = useCallback((next: ReadingDraft | null) => {
    currentDraft.current = next;
    setDraft(next);
  }, []);

  const keepDraft = useCallback((next: ReadingDraft) => {
    setCurrentDraft(next);
    return queueDraftWrite(userId, next);
  }, [userId, setCurrentDraft]);

  const updateTimer = useCallback((next: ReadingDraft) => {
    setError(null);
    void keepDraft(next).catch(() => {
      if (currentDraft.current === next) setError(draftWriteError);
    });
  }, [keepDraft]);

  useEffect(() => {
    let active = true;
    void loadDraft(userId).then((saved) => {
      if (!active) return;
      const now = Date.now();
      if (saved && hasPomodoroEnded(saved, now)) {
        updateTimer(stopReadingTimer(saved, now));
      } else {
        setCurrentDraft(saved);
      }
      if (saved) setVisible(true);
      setReady(true);
    }).catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [userId, loadAttempt, setCurrentDraft, updateTimer]);

  useEffect(() => {
    if (!draft || draft.finished || draft.mode !== 'pomodoro' || draft.runningSince === null) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function schedule(state?: string | null) {
      clearTimeout(timeout);
      if (!draft || currentDraft.current !== draft || (state && state !== 'active')) return;
      const now = Date.now();
      if (hasPomodoroEnded(draft, now)) {
        updateTimer(stopReadingTimer(draft, now));
        setVisible(true);
      } else {
        timeout = setTimeout(() => schedule(AppState.currentState), POMODORO_MS - elapsedReadingMs(draft, now));
      }
    }

    const subscription = AppState.addEventListener('change', schedule);
    schedule(AppState.currentState);
    return () => {
      clearTimeout(timeout);
      subscription.remove();
    };
  }, [draft, updateTimer]);

  useEffect(() => {
    notificationSessionActive.current = true;
    const unsubscribe = subscribeToSession(() => {
      notificationSessionActive.current = false;
      clearReadingNotification();
      request.current?.abort();
    });
    return () => {
      notificationSessionActive.current = false;
      unsubscribe();
      request.current?.abort();
    };
  }, []);

  const syncNotification = useCallback(() => {
    if (!readingNotification || !notificationSessionActive.current) return;
    const current = currentDraft.current;
    const snapshot = readingNotificationSnapshot(current, Date.now());
    if (!snapshot) {
      clearReadingNotification();
      setNotificationsBlocked(false);
      return;
    }
    void readingNotification.show(snapshot.draftId, snapshot.countdown, snapshot.whenMs, snapshot.pausedClock)
      .then((enabled) => {
        if (notificationSessionActive.current && currentDraft.current === current) setNotificationsBlocked(!enabled);
      }).catch(() => {});
  }, []);

  useEffect(() => {
    if (ready) syncNotification();
  }, [draft, ready, syncNotification]);

  useEffect(() => {
    if (!ready || !readingNotification) return;
    const notification = readingNotification;
    function openRequestedDraft() {
      void notification.consumeOpenRequest().then((draftId) => {
        if (draftId && notificationSessionActive.current && currentDraft.current?.id === draftId) setVisible(true);
      }).catch(() => {});
    }
    const open = notification.addListener('onOpenReadingTimer', openRequestedDraft);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        openRequestedDraft();
        syncNotification();
      }
    });
    openRequestedDraft();
    return () => {
      open.remove();
      appState.remove();
    };
  }, [ready, syncNotification]);

  function openTimer(entry: UserBook) {
    if (!ready) return;
    if (!currentDraft.current) {
      setError(null);
      setSetup({
        id: entry.id, title: entry.book.title.slice(0, 160), totalPages: entry.book.total_pages,
        currentPage: entry.current_page,
      });
    }
    setVisible(true);
  }

  function start(mode: TimerMode, startPage: number) {
    if (!setup || currentDraft.current) return;
    const book = { id: setup.id, title: setup.title, totalPages: latestTotalPages ?? setup.totalPages };
    updateTimer({
      id: uuid.v4(), book, mode, startPage, elapsedMs: 0,
      runningSince: Date.now(), finished: false, submittedPage: null,
    });
    if (readingNotification) {
      void requestReadingNotificationPermission().then(syncNotification, () => {});
    }
  }

  function togglePause() {
    const current = currentDraft.current;
    if (!current || current.finished) return;
    const now = Date.now();
    updateTimer(hasPomodoroEnded(current, now) ? stopReadingTimer(current, now) : pauseOrResumeReadingTimer(current, now));
  }

  function stop() {
    const current = currentDraft.current;
    if (current && !current.finished) updateTimer(stopReadingTimer(current, Date.now()));
  }

  function close() {
    if (request.current) return;
    setVisible(false);
    setSetup(null);
  }

  async function clearDraft() {
    await queueDraftWrite(userId, null);
    setCurrentDraft(null);
    setVisible(false);
    setSetup(null);
    setError(null);
  }

  async function discard() {
    const current = currentDraft.current;
    if (!current || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    if (current.runningSince !== null) {
      setCurrentDraft(pauseOrResumeReadingTimer(current, Date.now()));
    }
    try {
      await clearDraft();
    } catch {
      if (!controller.signal.aborted) setError('No se pudo descartar el borrador. Inténtalo de nuevo.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  async function save(endPage: number) {
    const current = currentDraft.current;
    if (!current?.finished || request.current) return;
    const next = { ...current, submittedPage: current.submittedPage ?? endPage };
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setError(null);
    let recorded = false;
    try {
      // Keep the exact payload and UUID until the server confirms the write.
      await keepDraft(next);
      const token = await getAccessToken();
      if (controller.signal.aborted) return;
      if (!token) throw new Error('Inicia sesión para guardar tu lectura.');
      await recordReadingSession({
        user_book_id: next.book.id, start_page: next.startPage, end_page: next.submittedPage,
        duration_seconds: sessionSeconds(next.elapsedMs), client_session_id: next.id,
      }, token, controller.signal);
      if (controller.signal.aborted) return;
      recorded = true;
      void queryClient.invalidateQueries({ queryKey: userBooksKey(userId) });
      void queryClient.invalidateQueries({ queryKey: readingSessionsKey(userId, next.book.id) });
      void queryClient.invalidateQueries({ queryKey: readingActivityKey(userId) });
      void queryClient.invalidateQueries({ queryKey: readingPeriodsKey(userId) });
      await clearDraft();
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 422) {
        updateTimer({ ...next, submittedPage: null });
        void queryClient.invalidateQueries({ queryKey: userBooksKey(userId) });
      }
      setError(recorded ? 'La sesión se guardó. Reintenta para cerrar el borrador.' : getApiErrorMessage(failure));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <ReadingTimerContext.Provider value={{
      activeBookId: draft?.book.id, ready, loadFailed, openTimer,
      retryLoad: () => { setLoadFailed(false); setLoadAttempt((attempt) => attempt + 1); },
    }}>
      {children}
      {visible && (draft || setup) && (
        <ReadingTimerModal
          draft={draft} setup={setup} latestTotalPages={latestTotalPages} saving={saving} error={error} onClose={close}
          notificationsBlocked={notificationsBlocked} onNotificationSettings={() => { void Linking.openSettings().catch(() => {}); }}
          onStart={start} onTogglePause={togglePause} onStop={stop}
          onSave={(page) => void save(page)} onDiscard={() => void discard()}
        />
      )}
    </ReadingTimerContext.Provider>
  );
}

export function useReadingTimer() {
  const timer = useContext(ReadingTimerContext);
  if (!timer) throw new Error('El temporizador requiere una sesión autenticada.');
  return timer;
}
