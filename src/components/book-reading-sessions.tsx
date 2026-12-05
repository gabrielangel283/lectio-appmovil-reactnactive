import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage, type UserBook } from '@/api';
import { useReadingHistory, useReadingSummary } from '@/api/sessions';
import { LibraryAction } from '@/components/add-book-button';
import { useReadingTimer } from '@/components/reading-timer-provider';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';
import { formatReadingDuration } from '@/utils/reading-timer';

const numberFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const historyPageSize = 5;

function ReadingQueryError({ error, retry, retrying }: { error: unknown; retry: () => void; retrying: boolean }) {
  const colors = useTheme();
  return (
    <View style={styles.group}>
      <Text accessibilityRole="alert" style={{ color: colors.error }}>{getApiErrorMessage(error)}</Text>
      <LibraryAction label={retrying ? 'Reintentando…' : 'Reintentar'} onPress={retry} disabled={retrying} secondary />
    </View>
  );
}

function ReadingPace({ userId, entry }: { userId: number; entry: UserBook }) {
  const colors = useTheme();
  const summary = useReadingSummary(userId, entry.id);
  const pace = summary.data;
  const estimatedMinutes = pace?.estimated_hours_remaining == null ? null : pace.estimated_hours_remaining * 60;
  const rate = pace?.pages_per_hour;
  const target = pace?.recommended_pomodoro_pages;
  const finished = entry.status === 'finished' || pace?.pages_remaining === 0;

  return (
    <View style={[styles.pace, { backgroundColor: colors.backgroundSelected }]}>
      {finished && <Text style={[styles.emphasis, { color: colors.text }]}>Libro terminado</Text>}
      {summary.error && <ReadingQueryError error={summary.error} retry={() => void summary.refetch()} retrying={summary.isFetching} />}
      {!pace && summary.isPending && <Text style={{ color: colors.textSecondary }}>Calculando tu ritmo…</Text>}
      {rate != null && (
        <Text style={[styles.emphasis, { color: colors.text }]}>
          {rate < 0.1 ? `< ${numberFormat.format(0.1)}` : numberFormat.format(rate)} pág./h
        </Text>
      )}
      {!finished && pace && (estimatedMinutes === null ? (
        <Text style={{ color: colors.textSecondary }}>Registra una sesión con avance para estimar tu ritmo y el tiempo restante.</Text>
      ) : (
        <>
          <Text style={{ color: colors.text }}>Tiempo estimado restante {estimatedMinutes < 1 ? '< 1 min' : formatReadingDuration(Math.round(estimatedMinutes) * 60)}</Text>
          {target !== null && target !== undefined && (
            <Text style={{ color: colors.textSecondary }}>Próximo Pomodoro · Intenta leer {target === 1 ? '1 página' : `${numberFormat.format(target)} páginas`} en 25 minutos.</Text>
          )}
        </>
      ))}
    </View>
  );
}

export function BookReadingControls({ userId, entry }: { userId: number; entry: UserBook }) {
  const colors = useTheme();
  const timer = useReadingTimer();
  const label = timer.activeBookId === undefined ? 'Iniciar sesión de lectura'
    : timer.activeBookId === entry.id ? 'Volver a la sesión de lectura' : 'Ver sesión de lectura en curso';

  return (
    <View style={styles.section}>
      {timer.loadFailed ? (
        <View style={styles.group}>
          <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo recuperar el temporizador.</Text>
          <LibraryAction label="Reintentar" onPress={timer.retryLoad} secondary />
        </View>
      ) : (
        <LibraryAction label={timer.ready ? label : 'Cargando temporizador…'} onPress={() => timer.openTimer(entry)} disabled={!timer.ready} />
      )}
      <ReadingPace userId={userId} entry={entry} />
    </View>
  );
}

export function BookReadingHistory({ userId, userBookId }: { userId: number; userBookId: number }) {
  const colors = useTheme();
  const history = useReadingHistory(userId, userBookId);
  const [visibleCount, setVisibleCount] = useState(historyPageSize);
  const sessions = history.data ?? [];

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Historial de lectura</Text>
      {history.error && <ReadingQueryError error={history.error} retry={() => void history.refetch()} retrying={history.isFetching} />}
      {history.isPending && <Text style={{ color: colors.textSecondary }}>Cargando sesiones…</Text>}
      {history.data?.length === 0 && !history.error && <Text style={{ color: colors.textSecondary }}>Aún no hay sesiones para este libro.</Text>}
      {sessions.slice(0, visibleCount).map((session) => {
        const seconds = session.duration_seconds ?? (session.duration_minutes == null ? null : session.duration_minutes * 60);
        const pages = session.pages_read === 1 ? '1 página leída' : `${numberFormat.format(session.pages_read)} páginas leídas`;
        return (
          <View key={session.id} style={[styles.row, { borderColor: colors.border }]}>
            <Text style={[styles.date, { color: colors.text }]}>{formatReadingDate(session.session_date.slice(0, 10))}</Text>
            <Text style={{ color: colors.textSecondary }}>Pág. {session.start_page} a {session.end_page} · {pages}</Text>
            <Text style={{ color: colors.textSecondary }}>{seconds === null ? 'Sin tiempo registrado' : formatReadingDuration(seconds)}</Text>
          </View>
        );
      })}
      {sessions.length > visibleCount && <LibraryAction label="Ver más sesiones" onPress={() => setVisibleCount((count) => count + historyPageSize)} secondary />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  group: { gap: 10 },
  pace: { padding: 14, borderRadius: 12, gap: 7 },
  heading: { fontSize: 18, fontWeight: '700' },
  emphasis: { fontSize: 16, fontWeight: '700' },
  row: { gap: 4, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  date: { fontWeight: '600' },
});
