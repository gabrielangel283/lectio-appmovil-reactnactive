import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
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
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { mainSections } from '@/constants/main-sections';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate, libraryHref } from '@/utils/library';
import { calendarDate, formatReadingRange, readingDayCount, summarizeReadingDays, validateReadingDates } from '@/utils/reading-period';
import { formatReadingDuration } from '@/utils/reading-timer';

const presets = [7, 30, 90] as const;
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
  const customRange = 'start_date' in filter ? filter : undefined;
  const appliedDates = data ?? customRange;
  const active = 'days' in filter ? filter.days : null;
  const validation = draft && showValidation ? validateReadingDates(draft, today) : null;

  function choosePreset(days: ReadingPreset) {
    setDraft(null);
    onChange({ days });
  }

  function toggleCustomRange() {
    setShowValidation(false);
    setDraft(draft ? null : {
      start_date: appliedDates?.start_date ?? today,
      end_date: appliedDates?.end_date ?? today,
    });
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
    <View style={[styles.period, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.periodHeader}>
        <View style={[styles.iconTile, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={icons.calendar} size={21} tintColor={colors.accent} aria-hidden />
        </View>
        <View style={styles.periodHeading}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Período de lectura</Text>
          {appliedDates && (
            <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.periodLabel, { color: colors.textSecondary }]}>
              {formatReadingRange(appliedDates.start_date, appliedDates.end_date)}
            </Text>
          )}
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Períodos rápidos" style={[styles.presets, { backgroundColor: colors.field, borderColor: colors.border }]}>
        {presets.map((days) => {
          const selected = active === days;
          return (
            <Pressable key={days} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected}
              onPress={() => choosePreset(days)} style={({ pressed }) => [styles.preset,
                selected && { backgroundColor: colors.button }, pressed && styles.pressed]}>
              <Text style={[styles.presetLabel, { color: selected ? '#FFFFFF' : colors.text }]}>{days} días</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!draft }} aria-expanded={!!draft}
        accessibilityLabel={customRange ? 'Rango personalizado, aplicado' : 'Rango personalizado'} onPress={toggleCustomRange}
        style={({ pressed }) => [styles.customToggle, { borderColor: draft || customRange ? colors.accent : colors.border,
          backgroundColor: draft || customRange ? colors.backgroundSelected : colors.backgroundElement }, pressed && styles.pressed]}>
        <SymbolView name={icons.filter} size={19} tintColor={colors.accent} aria-hidden />
        <Text style={[styles.customLabel, { color: colors.text }]}>Rango personalizado</Text>
        {customRange && <SymbolView name={icons.check} size={16} tintColor={colors.accent} aria-hidden />}
        <SymbolView name={draft ? icons.up : icons.down} size={16} tintColor={colors.textSecondary} aria-hidden />
      </Pressable>
      {draft && (
        <View style={[styles.custom, { borderColor: colors.border }]}>
          <View style={styles.dates}>
            <StatisticsDateField label="Desde" maximum={today} value={draft.start_date}
              onChange={(start_date) => setDraft((current) => current && { ...current, start_date })} />
            <StatisticsDateField label="Hasta" maximum={today} value={draft.end_date}
              onChange={(end_date) => setDraft((current) => current && { ...current, end_date })} />
          </View>
          {validation && <Text accessibilityRole="alert" style={{ color: colors.error }}>{validation}</Text>}
          <View style={styles.dates}>
            <View style={styles.control}><LibraryAction label="Cancelar" onPress={() => setDraft(null)} secondary /></View>
            <View style={styles.control}><LibraryAction label="Aplicar" icon={icons.check} onPress={apply} /></View>
          </View>
        </View>
      )}
    </View>
  );
}

function PeriodSummary({ data, goal }: { data: ReadingPeriod; goal: number | undefined }) {
  const colors = useTheme();
  const summary = summarizeReadingDays(data.daily, goal);
  const periodDays = readingDayCount(data);
  const metrics = [
    { label: 'Páginas leídas', value: numbers.format(summary.pages), icon: icons.pages, featured: true },
    { label: 'Tiempo registrado', value: summary.seconds === null ? '—' : formatReadingDuration(summary.seconds).replace(/(\d) (h|min|s)/g, '$1\u00A0$2'), icon: icons.time, compact: true },
    { label: 'Sesiones', value: numbers.format(summary.sessions), icon: icons.sessions },
    { label: 'Días con actividad', value: numbers.format(data.daily.length), icon: icons.activeDays },
  ];

  return (
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Resumen del período</Text>
      <View style={styles.metrics}>
        {metrics.map(({ label, value, icon, compact, featured }) => (
          <View key={label} style={[styles.metric, featured ? lectiioStyles.blueGradient : { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <View style={[styles.metricIcon, { backgroundColor: featured ? 'rgba(255, 255, 255, 0.18)' : colors.backgroundSelected }]}>
              <SymbolView name={icon} size={18} tintColor={featured ? lectiioColors.white : colors.accent} aria-hidden />
            </View>
            <View style={styles.metricCopy}>
              <Text style={[styles.metricValue, compact && styles.durationValue, { color: featured ? lectiioColors.white : colors.text }]}
                accessibilityLabel={value === '—' ? 'Sin tiempo registrado' : undefined}>{value}</Text>
              <Text style={[styles.metricLabel, { color: featured ? lectiioColors.ice : colors.textSecondary }]}>{label}</Text>
            </View>
          </View>
        ))}
      </View>
      {Boolean(goal || summary.best) && (
        <View style={[styles.insights, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          {!!goal && (
            <View style={styles.insight}>
              <View style={[styles.metricIcon, { backgroundColor: colors.backgroundSelected }]}>
                <SymbolView name={icons.goal} size={18} tintColor={colors.accent} aria-hidden />
              </View>
              <View style={styles.insightCopy}>
                <Text style={[styles.insightLabel, { color: colors.text }]}>Meta diaria · {readingPages(goal)}</Text>
                <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>Alcanzada en {numbers.format(summary.goalDays)} de {numbers.format(periodDays)} días</Text>
                <View aria-hidden style={[styles.goalTrack, { backgroundColor: colors.backgroundSelected }]}>
                  <View style={[styles.goalFill, { backgroundColor: colors.accent, width: `${summary.goalDays / periodDays * 100}%` }]} />
                </View>
              </View>
            </View>
          )}
          {summary.best && (
            <View style={[styles.insight, !!goal && styles.insightDivider, { borderColor: colors.border }]}>
              <View style={[styles.metricIcon, { backgroundColor: colors.backgroundSelected }]}>
                <SymbolView name={icons.best} size={18} tintColor={colors.accent} aria-hidden />
              </View>
              <View style={styles.insightCopy}>
                <Text style={[styles.insightLabel, { color: colors.text }]}>Día con más páginas · {readingPages(summary.best.pages_read)}</Text>
                <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>{formatReadingDate(summary.best.date)}</Text>
              </View>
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
          <View accessibilityLiveRegion="polite" aria-live="polite" style={[styles.loading, { borderColor: colors.border, backgroundColor: colors.backgroundElement }]}>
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
  screen: { gap: 18 },
  period: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 12 },
  periodHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  periodHeading: { flex: 1, gap: 2 },
  iconTile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderWidth: 1, borderRadius: 14 },
  preset: { flexGrow: 1, flexBasis: '28%', minHeight: 44, padding: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  presetLabel: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  pressed: { opacity: 0.72 },
  periodLabel: { fontSize: 13, lineHeight: 19, fontVariant: ['tabular-nums'] },
  customToggle: { minHeight: 46, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  customLabel: { flex: 1, fontSize: 14, fontWeight: '700' },
  custom: { gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  control: { flex: 1, minWidth: 100 },
  loading: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderWidth: 1, borderRadius: 16 },
  summary: { gap: 11 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flexGrow: 1, flexBasis: '46%', minWidth: 0, minHeight: 106, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'transparent', padding: 12, gap: 8 },
  metricIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricCopy: { marginTop: 'auto', gap: 2 },
  metricValue: { fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  durationValue: { fontSize: 19 },
  metricLabel: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  insights: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 13 },
  insight: { flexDirection: 'row', gap: 10, paddingVertical: 11 },
  insightCopy: { flex: 1, gap: 2 },
  insightDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  insightLabel: { fontSize: 14, fontWeight: '700' },
  goalTrack: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  goalFill: { height: '100%', borderRadius: 3 },
});
