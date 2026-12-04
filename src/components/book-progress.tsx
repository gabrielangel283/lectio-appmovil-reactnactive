import { StyleSheet, Text, View } from 'react-native';

import type { UserBook } from '@/api';
import { useTheme } from '@/hooks/use-theme';

const percentFormat = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 1 });

export function BookProgress({ entry }: { entry: UserBook }) {
  const colors = useTheme();
  const progress = Math.max(0, Math.min(100, entry.progress_percent));
  const percentage = percentFormat.format(progress / 100);
  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={[styles.text, { color: colors.textSecondary }]}>Pág. {entry.current_page} de {entry.book.total_pages}</Text>
        <Text style={[styles.percent, { color: colors.accent }]}>{percentage}</Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Progreso de lectura"
        accessibilityValue={{ min: 0, max: 100, now: progress, text: percentage }}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-valuetext={percentage}
        style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
        <View style={[styles.fill, { width: `${progress}%`, backgroundColor: colors.accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 7 },
  copy: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  text: { fontSize: 12 },
  percent: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
