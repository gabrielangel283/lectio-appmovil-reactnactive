import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage, type UserBook } from '@/api';
import type { useReadingActivity } from '@/api/reading-activity';
import { LibraryFeedback } from '@/components/library-feedback';
import { useReadingTimer } from '@/components/reading-timer-provider';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate, libraryHref } from '@/utils/library';
import { formatReadingDuration } from '@/utils/reading-timer';

const numberFormat = new Intl.NumberFormat('es-PE');

export function HomeReadingActivity({ activity, reading, emptyLibrary }: {
  activity: ReturnType<typeof useReadingActivity>;
  reading: UserBook | undefined;
  emptyLibrary: boolean;
}) {
  const timer = useReadingTimer();
  const colors = useTheme();
  const textColor = { color: colors.text };
  const secondaryColor = { color: colors.textSecondary };
  const data = activity.data;
  const emptyAction = reading ? 'Iniciar sesión de lectura' : emptyLibrary ? 'Agregar un libro' : 'Elegir un libro';

  function beginReading() {
    if (reading) {
      if (timer.ready) timer.openTimer(reading);
      else router.push({ pathname: '/biblioteca/[userBookId]', params: { userBookId: reading.id } });
    } else {
      router.navigate(emptyLibrary ? '/biblioteca/agregar' : libraryHref());
    }
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, textColor]}>Tu actividad de lectura</Text>
      {activity.error && (
        <LibraryFeedback title="No se pudo cargar tu actividad" description={getApiErrorMessage(activity.error)}
          actionLabel={activity.isFetching ? 'Reintentando…' : 'Reintentar'} onAction={() => void activity.refetch()} disabled={activity.isFetching} />
      )}
      {!data && activity.isPending && (
        <Text accessibilityLiveRegion="polite" aria-live="polite" style={secondaryColor}>Cargando actividad…</Text>
      )}
      {data && (
        <>
          <View style={[styles.week, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
            <Text accessibilityRole="header" style={[styles.subheading, textColor]}>Últimos 7 días</Text>
            <View style={styles.metrics}>
              {[
                { label: 'Páginas', value: numberFormat.format(data.pages_last_7_days) },
                { label: 'Sesiones', value: numberFormat.format(data.sessions_last_7_days) },
                { label: 'Tiempo registrado', value: formatReadingDuration(data.seconds_last_7_days) },
              ].map(({ label, value }) => (
                <View key={label} style={styles.metric}>
                  <Text style={[styles.metricValue, textColor]}>{value}</Text>
                  <Text style={[styles.metricLabel, secondaryColor]}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
          {data.recent_sessions.length === 0 ? (
            <LibraryFeedback title="Aún no tienes sesiones de lectura" actionLabel={emptyAction} onAction={beginReading} />
          ) : (
            <View style={[styles.recent, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <Text accessibilityRole="header" style={[styles.recentHeading, styles.subheading, textColor]}>Sesiones recientes</Text>
              {data.recent_sessions.map((session) => {
                const date = formatReadingDate(session.session_date.slice(0, 10));
                const pages = session.pages_read === 1 ? '1 página' : `${numberFormat.format(session.pages_read)} páginas`;
                const duration = session.duration_seconds === null ? 'Sin tiempo registrado' : formatReadingDuration(session.duration_seconds);
                const content = (
                  <View style={styles.sessionCopy}>
                    <Text style={[styles.bookTitle, textColor]} numberOfLines={2}>{session.book_title}</Text>
                    <Text style={[styles.sessionDetails, secondaryColor]}>{date}</Text>
                    <Text style={[styles.sessionDetails, secondaryColor]}>{pages} · {duration}</Text>
                  </View>
                );
                const rowStyle = [styles.session, { borderColor: colors.border }];
                if (session.in_library === false) {
                  return <View key={session.id} style={rowStyle}>{content}</View>;
                }
                return (
                  <Link key={session.id} href={{ pathname: '/biblioteca/[userBookId]', params: { userBookId: session.user_book_id, seccion: 'historial' } }}
                    style={rowStyle} asChild>
                    <Pressable accessibilityRole="link" accessibilityLabel={`${session.book_title}, ${date}, ${pages}, ${duration}`}
                      accessibilityHint="Abre el historial del libro">
                      {content}
                      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={colors.textSecondary} aria-hidden />
                    </Pressable>
                  </Link>
                );
              })}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginBottom: 20 },
  heading: { fontSize: 20, fontWeight: '700' },
  subheading: { fontSize: 15, fontWeight: '700' },
  week: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 12 },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, minWidth: 0, gap: 3 },
  metricValue: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metricLabel: { fontSize: 12, fontWeight: '600' },
  recent: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  recentHeading: { padding: 14 },
  session: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: StyleSheet.hairlineWidth },
  sessionCopy: { flex: 1, minWidth: 0, gap: 3 },
  bookTitle: { fontSize: 15, fontWeight: '700' },
  sessionDetails: { fontSize: 13 },
});
