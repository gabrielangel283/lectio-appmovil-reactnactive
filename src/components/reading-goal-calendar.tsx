import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReadingPeriod } from '@/api/reading-period';
import { readingPages } from '@/components/reading-statistics-charts';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';
import { type ReadingGoalDay, readingGoalMonth, summarizeReadingGoals } from '@/utils/reading-period';

const weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const numbers = new Intl.NumberFormat('es-PE');
const statuses = {
  reached: { label: 'Cumplida', marker: '✓' },
  'in-progress': { label: 'En curso', marker: '◔' },
  below: { label: 'Por debajo', marker: '●' },
  empty: { label: 'Sin páginas', marker: '−' },
};

function DayCell({ day, selected, isToday, onSelect }: {
  day: ReadingGoalDay;
  selected: boolean;
  isToday: boolean;
  onSelect: () => void;
}) {
  const colors = useTheme();
  const { label, marker } = statuses[day.status];
  const highlighted = day.status === 'reached' || day.status === 'in-progress';
  const foreground = highlighted ? colors.accent : colors.textSecondary;
  const dateLabel = `${isToday ? 'Hoy, ' : ''}${formatReadingDate(day.date)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dateLabel}, ${label}, ${numbers.format(day.pages)} de ${readingPages(day.goal)}`}
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={({ pressed }) => [styles.column, styles.cell, {
        backgroundColor: highlighted ? colors.backgroundSelected : colors.field,
        borderColor: selected || isToday ? colors.accent : 'transparent',
      }, pressed && styles.pressed]}>
      <Text style={[styles.dayNumber, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {Number(day.date.slice(-2))}
      </Text>
      <Text aria-hidden style={[styles.dayMarker, { color: foreground }]}>{marker}</Text>
    </Pressable>
  );
}

export function ReadingGoalCalendar({ period }: { period: ReadingPeriod }) {
  const colors = useTheme();
  const [offset, setOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>();
  const summary = useMemo(() => summarizeReadingGoals(period), [period]);
  const month = useMemo(() => summary && readingGoalMonth(period, summary.start_date, offset), [period, summary, offset]);
  const selected = month?.weeks.flat().find((day) => day?.date === (selectedDate ?? period.today));

  function moveMonth(value: number) {
    setOffset(value);
    setSelectedDate(undefined);
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={icons.activeDays} size={22} tintColor={colors.accent} aria-hidden />
        </View>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Calendario de metas</Text>
          {summary && (
            <Text style={[styles.copy, { color: colors.textSecondary }]}>
              Meta cumplida en {numbers.format(summary.reached)} de {numbers.format(summary.days)} {summary.days === 1 ? 'día' : 'días'}
            </Text>
          )}
        </View>
      </View>
      {month ? (
        <>
          <View style={[styles.navigation, { borderColor: colors.border }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" disabled={!month.hasOlder}
              onPress={() => moveMonth(offset + 1)} style={({ pressed }) => [styles.navButton, (pressed || !month.hasOlder) && styles.pressed]}>
              <SymbolView name={icons.back} size={21} tintColor={month.hasOlder ? colors.accent : colors.textSecondary} aria-hidden />
            </Pressable>
            <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.month, { color: colors.text }]}>{month.label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" disabled={offset === 0}
              onPress={() => moveMonth(offset - 1)} style={({ pressed }) => [styles.navButton, (pressed || offset === 0) && styles.pressed]}>
              <SymbolView name={icons.forward} size={21} tintColor={offset > 0 ? colors.accent : colors.textSecondary} aria-hidden />
            </Pressable>
          </View>
          <View style={styles.grid}>
            <View style={styles.row} aria-hidden>
              {weekDays.map((label) => (
                <Text key={label} numberOfLines={1} adjustsFontSizeToFit
                  style={[styles.column, styles.weekDay, { color: colors.textSecondary }]}>{label}</Text>
              ))}
            </View>
            {month.weeks.map((week) => (
              <View key={week.find((day) => day !== null)?.date} style={styles.row}>
                {week.map((day, column) => day ? (
                  <DayCell key={day.date} day={day} selected={day.date === selected?.date}
                    isToday={day.date === period.today} onSelect={() => setSelectedDate(day.date)} />
                ) : <View key={weekDays[column]} style={styles.column} aria-hidden />)}
              </View>
            ))}
          </View>
          <View style={styles.legend}>
            {Object.values(statuses).map(({ label, marker }) => (
              <View key={label} style={styles.legendItem}>
                <Text aria-hidden style={[styles.legendMarker, { color: colors.accent }]}>{marker}</Text>
                <Text style={[styles.copy, { color: colors.textSecondary }]}>{label}</Text>
              </View>
            ))}
          </View>
          {selected && (
            <View accessibilityLiveRegion="polite" aria-live="polite" style={[styles.detail, { backgroundColor: colors.backgroundSelected }]}>
              <Text style={[styles.detailTitle, { color: colors.text }]}>
                {selected.date === period.today ? 'Hoy · ' : ''}{formatReadingDate(selected.date)}
              </Text>
              <Text style={[styles.copy, { color: colors.textSecondary }]}>
                {numbers.format(selected.pages)} de {readingPages(selected.goal)} · {statuses[selected.status].label}
              </Text>
            </View>
          )}
        </>
      ) : (
        <Text style={[styles.copy, { color: colors.textSecondary }]}>No hay una meta registrada para este período.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '800' },
  copy: { fontSize: 13, lineHeight: 19 },
  navigation: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4, gap: 6 },
  navButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  month: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700' },
  grid: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  column: { flex: 1, minWidth: 0 },
  weekDay: { fontSize: 11, fontWeight: '600', textAlign: 'center', paddingBottom: 4 },
  cell: { minHeight: 44, borderRadius: 9, borderWidth: 1, paddingVertical: 2, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dayMarker: { fontSize: 11, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 13, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendMarker: { fontSize: 12, fontWeight: '700' },
  detail: { borderRadius: 12, padding: 10, gap: 2 },
  detailTitle: { fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.65 },
});
