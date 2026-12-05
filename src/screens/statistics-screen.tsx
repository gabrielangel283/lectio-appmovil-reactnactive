import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { useReadingPeriod, type ReadingDates, type ReadingPeriod, type ReadingPeriodFilter, type ReadingPreset } from '@/api/reading-period';
import { useAuth } from '@/auth/provider';
import { LibraryAction } from '@/components/add-book-button';
import { LibraryFeedback } from '@/components/library-feedback';
import { ReadingBooksChart, readingPages, ReadingWindowChart } from '@/components/reading-statistics-charts';
import { SectionScreen } from '@/components/section-screen';
import { StatisticsDateField } from '@/components/statistics-date-field';
import { mainSections } from '@/constants/main-sections';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate, libraryHref } from '@/utils/library';
import { calendarDate, readingDayCount, summarizeReadingDays, validateReadingDates } from '@/utils/reading-period';
import { formatReadingDuration } from '@/utils/reading-timer';

const choices = [7, 30, 90, 'personalizado'] as const;
const numbers = new Intl.NumberFormat('es-PE');

function PeriodControls({ filter, data, onChange }: {
  filter: ReadingPeriodFilter;
  data: ReadingPeriod | undefined;
  onChange: (filter: ReadingPeriodFilter) => void;
}) {
  const colors = useTheme();
  const [draft, setDraft] = useState<ReadingDates | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const today = data?.today ?? calendarDate(new Date());
  const appliedDates = data ?? ('start_date' in filter ? filter : undefined);
  const active = !draft && 'days' in filter ? filter.days : 'personalizado';
  const validation = draft && showValidation ? validateReadingDates(draft, today) : null;

  function choose(choice: ReadingPreset | 'personalizado') {
    setShowValidation(false);
    if (choice === 'personalizado') {
      if (draft) return;
      const dates = 'days' in filter ? data : filter;
      setDraft({ start_date: dates?.start_date ?? today, end_date: dates?.end_date ?? today });
    } else {
      setDraft(null);
      onChange({ days: choice });
    }
  }

  function apply() {
    if (!draft) return;
    if (validateReadingDates(draft, today)) {
      setShowValidation(true);
      return;
    }
    onChange(draft);
    setDraft(null);
  }

  return (
    <View style={[styles.period, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Período de lectura</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Período de lectura" style={styles.choices}>
        {choices.map((choice) => {
          const selected = active === choice;
          return (
            <Pressable key={choice} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => choose(choice)}
              style={({ pressed }) => [styles.chip, { backgroundColor: selected ? colors.button : colors.backgroundElement,
                borderColor: selected ? colors.button : colors.border }, pressed && styles.pressed]}>
              <Text style={[styles.chipLabel, { color: selected ? '#FFFFFF' : colors.text }]}>{choice === 'personalizado' ? 'Personalizado' : `${choice} días`}</Text>
            </Pressable>
          );
        })}
      </View>
      {draft && (
        <View style={styles.custom}>
          <View style={styles.dates}>
            <StatisticsDateField label="Desde" maximum={today} value={draft.start_date}
              onChange={(start_date) => setDraft((current) => current && { ...current, start_date })} />
            <StatisticsDateField label="Hasta" maximum={today} value={draft.end_date}
              onChange={(end_date) => setDraft((current) => current && { ...current, end_date })} />
          </View>
          {validation && <Text accessibilityRole="alert" style={{ color: colors.error }}>{validation}</Text>}
          <View style={styles.dates}>
            <View style={styles.control}><LibraryAction label="Cancelar" onPress={() => setDraft(null)} secondary /></View>
            <View style={styles.control}><LibraryAction label="Aplicar" onPress={apply} /></View>
          </View>
        </View>
      )}
      {appliedDates && (
        <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.periodLabel, { color: colors.textSecondary }]}>
          {appliedDates.start_date === appliedDates.end_date ? formatReadingDate(appliedDates.start_date)
            : `${formatReadingDate(appliedDates.start_date)} – ${formatReadingDate(appliedDates.end_date)}`}
        </Text>
      )}
    </View>
  );
}

function PeriodSummary({ data, goal }: { data: ReadingPeriod; goal: number | undefined }) {
  const colors = useTheme();
  const summary = summarizeReadingDays(data.daily, goal);
  const metrics = [
    { label: 'Páginas leídas', value: numbers.format(summary.pages) },
    { label: 'Tiempo registrado', value: summary.seconds === null ? '—' : formatReadingDuration(summary.seconds).replace(/(\d) (h|min|s)/g, '$1\u00A0$2'), compact: true },
    { label: 'Sesiones', value: numbers.format(summary.sessions) },
    { label: 'Días con actividad', value: numbers.format(data.daily.length) },
  ];

  return (
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Resumen del período</Text>
      <View style={styles.metrics}>
        {metrics.map(({ label, value, compact }) => (
          <View key={label} style={[styles.metric, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <Text style={[styles.metricValue, compact && styles.durationValue, { color: colors.text }]} accessibilityLabel={value === '—' ? 'Sin tiempo registrado' : undefined}>{value}</Text>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>
      {(goal || summary.best) && (
        <View style={[styles.insights, { borderColor: colors.border }]}>
          {!!goal && (
            <View style={styles.insight}>
              <Text style={[styles.insightLabel, { color: colors.text }]}>Meta diaria · {readingPages(goal)}</Text>
              <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>Alcanzada en {numbers.format(summary.goalDays)} de {numbers.format(readingDayCount(data))} días</Text>
            </View>
          )}
          {summary.best && (
            <View style={styles.insight}>
              <Text style={[styles.insightLabel, { color: colors.text }]}>Día con más páginas · {readingPages(summary.best.pages_read)}</Text>
              <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>{formatReadingDate(summary.best.date)}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export default function StatisticsScreen() {
  const { user } = useAuth();
  return <UserStatistics key={user?.id} userId={user?.id} goal={user?.daily_page_goal} />;
}

function UserStatistics({ userId, goal }: { userId: number | undefined; goal: number | undefined }) {
  const [filter, setFilter] = useState<ReadingPeriodFilter>({ days: 30 });
  const colors = useTheme();
  const query = useReadingPeriod(userId, filter);
  const data = query.data;

  return (
    <SectionScreen {...mainSections.estadisticas}>
      <View style={styles.screen}>
        <PeriodControls filter={filter} data={data} onChange={setFilter} />
        {query.isPending && (
          <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.loading}>
            <ActivityIndicator color={colors.accent} />
            <Text style={{ color: colors.textSecondary }}>Cargando estadísticas…</Text>
          </View>
        )}
        {query.error && (
          <LibraryFeedback title="No se pudieron cargar las estadísticas" description={getApiErrorMessage(query.error)}
            actionLabel={query.isFetching ? 'Reintentando…' : 'Reintentar'} onAction={() => void query.refetch()} disabled={query.isFetching} />
        )}
        {data && (
          <View key={`${data.start_date}/${data.end_date}`} style={styles.screen}>
            <PeriodSummary data={data} goal={goal} />
            {data.daily.length > 0 ? (
              <>
                <ReadingWindowChart period={data} />
                <ReadingWindowChart period={data} weekly />
                <ReadingBooksChart books={data.top_books} />
              </>
            ) : (
              <LibraryFeedback title="Aún no hay sesiones en este período" description="Registra una sesión desde el detalle de un libro para ver aquí tu actividad."
                actionLabel="Ver biblioteca" onAction={() => router.navigate(libraryHref())} />
            )}
          </View>
        )}
      </View>
    </SectionScreen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 16 },
  period: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { minHeight: 44, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 22, borderWidth: 1, justifyContent: 'center' },
  chipLabel: { fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.65 },
  periodLabel: { fontSize: 13, lineHeight: 19 },
  custom: { gap: 10 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  control: { flex: 1, minWidth: 100 },
  loading: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 12 },
  summary: { gap: 10 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, flexBasis: '46%', minWidth: 0, minHeight: 79, borderRadius: 14, borderWidth: 1, padding: 12, justifyContent: 'center', gap: 3 },
  metricValue: { fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'] },
  durationValue: { fontSize: 18 },
  metricLabel: { fontSize: 13, fontWeight: '600' },
  insights: { borderTopWidth: 1, paddingTop: 10, gap: 8 },
  insight: { gap: 2 },
  insightLabel: { fontSize: 14, fontWeight: '700' },
});
