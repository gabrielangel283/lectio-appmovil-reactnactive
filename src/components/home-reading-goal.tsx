import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReadingActivity } from '@/api/reading-activity';
import { ReadingGoalEditor, type ReadingGoalMode } from '@/components/reading-goal-editor';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingRange, readingPages, scheduledWeeklyGoalLabel } from '@/utils/reading-period';

const numbers = new Intl.NumberFormat('es-PE');
const percent = new Intl.NumberFormat('es-PE', { style: 'percent' });
const onBlue = { color: lectiioColors.ice };

function GoalProgress({ label, pages, goal, featured = false }: {
  label: string; pages: number; goal: number; featured?: boolean;
}) {
  const colors = useTheme();
  const remaining = Math.max(0, goal - pages);
  const reached = remaining === 0;
  const progress = Math.min(pages, goal) / goal;
  const amount = `${numbers.format(pages)} de ${readingPages(goal)}`;
  const mainColor = featured ? lectiioColors.white : colors.text;
  const detailColor = featured ? lectiioColors.ice : colors.textSecondary;
  const highlight = featured ? lectiioColors.white : colors.accent;

  return (
    <View style={styles.progress}>
      <View style={styles.progressRow}>
        <View style={styles.amount}>
          <Text style={[styles.number, { color: mainColor }]}>{numbers.format(pages)}</Text>
          <Text style={[styles.copy, { color: detailColor }]}>de {readingPages(goal)}</Text>
        </View>
        <View style={[styles.status, { backgroundColor: featured ? 'rgba(255, 255, 255, 0.17)' : colors.backgroundSelected }]}>
          {reached && <SymbolView name={icons.check} size={14} tintColor={highlight} aria-hidden />}
          <Text style={[styles.statusLabel, { color: highlight }]}>{reached ? 'Cumplida' : percent.format(Math.floor(pages * 100 / goal) / 100)}</Text>
        </View>
      </View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: goal, now: Math.min(pages, goal), text: amount }}
        aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(pages, goal)} aria-valuetext={amount}
        style={[styles.track, { backgroundColor: featured ? 'rgba(255, 255, 255, 0.24)' : colors.backgroundSelected }]}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: highlight }]} />
      </View>
      <Text style={[styles.copy, { color: detailColor }]}>
        {reached
          ? pages === goal ? 'Llegaste a tu objetivo' : `${readingPages(pages - goal)} por encima de tu objetivo`
          : `${remaining === 1 ? 'Falta' : 'Faltan'} ${readingPages(remaining)} para tu meta`}
      </Text>
    </View>
  );
}

export function HomeReadingGoal({ dailyGoal, activity, loading, onSaveDaily, onSaveWeekly }: {
  dailyGoal: number;
  activity: ReadingActivity | undefined;
  loading: boolean;
  onSaveDaily: (goal: number) => Promise<void>;
  onSaveWeekly: (goal: number | null) => Promise<void>;
}) {
  const colors = useTheme();
  const [editor, setEditor] = useState<ReadingGoalMode | null>(null);
  const weekly = activity?.weekly_goal;
  const weeklyGoal = weekly?.current_goal?.weekly_page_goal;
  const detailColor = { color: colors.textSecondary };

  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.tile, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={icons.goal} size={22} tintColor={colors.accent} aria-hidden />
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Metas de lectura</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Editar metas de lectura" onPress={() => setEditor('daily')}
          style={({ pressed }) => [styles.edit, { backgroundColor: colors.field, borderColor: colors.border }, pressed && styles.pressed]}>
          <SymbolView name={icons.edit} size={16} tintColor={colors.accent} aria-hidden />
          <Text style={[styles.label, { color: colors.accent }]}>Editar</Text>
        </Pressable>
      </View>
      <View style={styles.goals}>
        <View style={[styles.goal, styles.dailyGoal, lectiioStyles.blueGradient]}>
          <View style={styles.goalHeader}>
            <View style={[styles.goalIcon, styles.dailyIcon]}>
              <SymbolView name={icons.day} size={18} tintColor={lectiioColors.white} aria-hidden />
            </View>
            <Text style={[styles.goalTitle, { color: lectiioColors.white }]}>Meta diaria</Text>
          </View>
          {activity ? <GoalProgress label="Progreso de la meta diaria" pages={activity.pages_today} goal={dailyGoal} featured /> : (
            <View style={styles.progress}>
              <Text style={[styles.goalTitle, { color: lectiioColors.white }]}>{readingPages(dailyGoal)} al día</Text>
              <Text style={[styles.copy, onBlue]}>{loading ? 'Cargando avance…' : 'Avance no disponible'}</Text>
            </View>
          )}
        </View>
        {weekly && (
          <View style={[styles.goal, { backgroundColor: colors.field, borderColor: colors.border }]}>
            <View style={styles.goalHeader}>
              <View style={[styles.goalIcon, { backgroundColor: colors.backgroundSelected }]}>
                <SymbolView name={icons.calendar} size={17} tintColor={colors.accent} aria-hidden />
              </View>
              <View style={styles.goalHeading}>
                <Text style={[styles.goalTitle, { color: colors.text }]}>Meta semanal</Text>
                <Text style={[styles.copy, detailColor]}>{formatReadingRange(weekly.week_start, weekly.week_end)}</Text>
              </View>
            </View>
            {weeklyGoal == null ? (
              <>
                <Text style={[styles.label, { color: colors.text }]}>{readingPages(weekly.pages_read)} esta semana</Text>
                {!weekly.scheduled_goal && (
                  <Pressable accessibilityRole="button" onPress={() => setEditor('weekly')}
                    style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                    <SymbolView name={icons.add} size={17} tintColor={colors.accent} aria-hidden />
                    <Text style={[styles.label, styles.linkLabel, { color: colors.accent }]}>Configurar meta semanal</Text>
                  </Pressable>
                )}
              </>
            ) : <GoalProgress label="Progreso de la meta semanal" pages={weekly.pages_read} goal={weeklyGoal} />}
            {weekly.scheduled_goal && (
              <View style={[styles.schedule, { borderColor: colors.border }]}>
                <SymbolView name={icons.time} size={15} tintColor={colors.accent} aria-hidden />
                <Text style={[styles.copy, styles.linkLabel, detailColor]}>{scheduledWeeklyGoalLabel(weekly.scheduled_goal)}</Text>
              </View>
            )}
          </View>
        )}
      </View>
      <Link href="/estadisticas" asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => [styles.link, styles.history, pressed && styles.pressed]}>
          <SymbolView name={icons.history} size={18} tintColor={colors.accent} aria-hidden />
          <Text style={[styles.label, styles.historyLabel, { color: colors.accent }]}>Ver historial de metas</Text>
          <SymbolView name={icons.forward} size={14} tintColor={colors.accent} aria-hidden />
        </Pressable>
      </Link>
      {editor && (
        <ReadingGoalEditor initialMode={editor} dailyGoal={dailyGoal}
          dailyEffectiveDate={activity?.daily_goal_effective_date} previousDailyGoal={activity?.previous_daily_goal}
          weekly={weekly} onClose={() => setEditor(null)} onSaveDaily={onSaveDaily} onSaveWeekly={onSaveWeekly} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 14, paddingBottom: 4, gap: 12, marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  tile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minWidth: 100, fontSize: 18, fontWeight: '800' },
  edit: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  goal: { flexBasis: 215, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  dailyGoal: { borderColor: 'transparent' },
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalHeading: { flex: 1 },
  goalIcon: { width: 33, height: 33, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dailyIcon: { backgroundColor: 'rgba(255, 255, 255, 0.17)' },
  goalTitle: { flexShrink: 1, fontSize: 15, fontWeight: '800' },
  progress: { gap: 7, marginTop: 'auto' },
  progressRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  amount: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  number: { fontSize: 31, fontWeight: '800', fontVariant: ['tabular-nums'] },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 7, paddingVertical: 4 },
  statusLabel: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { fontSize: 14, fontWeight: '700' },
  copy: { fontSize: 13, lineHeight: 19 },
  track: { height: 8, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  schedule: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, paddingTop: 8 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkLabel: { flexShrink: 1 },
  history: { paddingHorizontal: 2 },
  historyLabel: { flex: 1 },
  pressed: { opacity: 0.72 },
});
