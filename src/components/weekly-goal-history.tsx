import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ReadingPeriod } from '@/api/reading-period';
import { LibraryAction } from '@/components/add-book-button';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingRange, readingPages, weeklyGoalHistory } from '@/utils/reading-period';

const weeksPerPage = 6;
const numbers = new Intl.NumberFormat('es-PE');

export function WeeklyGoalHistory({ period }: { period: ReadingPeriod }) {
  const colors = useTheme();
  const [visibleWeeks, setVisibleWeeks] = useState(weeksPerPage);
  const history = weeklyGoalHistory(period);
  const reached = history.filter((week) => week.reached).length;

  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={icons.calendar} size={21} tintColor={colors.accent} aria-hidden />
        </View>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Historial semanal</Text>
          <Text style={[styles.copy, { color: colors.textSecondary }]}>
            {history.length > 0
              ? `${numbers.format(reached)} de ${numbers.format(history.length)} ${history.length === 1 ? 'meta cumplida' : 'metas cumplidas'}`
              : 'Aquí aparecen las metas de semanas completas del período seleccionado.'}
          </Text>
        </View>
      </View>
      {history.slice(0, visibleWeeks).map((week) => {
        const range = formatReadingRange(week.start, week.end);
        const amount = `${numbers.format(week.pages)} de ${readingPages(week.goal)}`;
        const statusColor = week.reached ? colors.accent : colors.textSecondary;
        return (
          <View key={week.start} style={[styles.row, { backgroundColor: colors.field, borderColor: colors.border }]}>
            <View style={styles.rowHeading}>
              <Text style={[styles.date, { color: colors.text }]}>{range}</Text>
              <View style={[styles.statusPill, { backgroundColor: week.reached ? colors.backgroundSelected : colors.backgroundElement }]}>
                <SymbolView name={week.reached ? icons.check : icons.goal} size={13} tintColor={statusColor} aria-hidden />
                <Text style={[styles.status, { color: statusColor }]}>{week.reached ? 'Cumplida' : 'Por debajo'}</Text>
              </View>
            </View>
            <Text style={[styles.copy, { color: colors.textSecondary }]}>{amount}</Text>
            <View accessible accessibilityRole="progressbar" accessibilityLabel={`Meta del ${range}`}
              accessibilityValue={{ min: 0, max: week.goal, now: Math.min(week.pages, week.goal), text: amount }}
              aria-valuemin={0} aria-valuemax={week.goal} aria-valuenow={Math.min(week.pages, week.goal)} aria-valuetext={amount}
              style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
              <View style={[styles.fill, { width: `${Math.min(1, week.pages / week.goal) * 100}%`, backgroundColor: colors.accent }]} />
            </View>
          </View>
        );
      })}
      {history.length > visibleWeeks && (
        <LibraryAction label="Ver más semanas" icon={icons.down} secondary onPress={() => setVisibleWeeks(visibleWeeks + weeksPerPage)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  heading: { flex: 1, gap: 3 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  row: { gap: 6, padding: 10, borderWidth: 1, borderRadius: 12 },
  rowHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  date: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  copy: { fontSize: 13, lineHeight: 19 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 10 },
  status: { fontSize: 12, fontWeight: '700' },
  track: { height: 6, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
