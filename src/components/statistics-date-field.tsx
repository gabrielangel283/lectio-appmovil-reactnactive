import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { LibraryAction } from '@/components/add-book-button';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';
import { calendarDate, formatShortReadingDate, pickerDate } from '@/utils/reading-period';

export interface StatisticsDateFieldProps {
  label: string;
  value: string;
  maximum: string;
  onChange: (date: string) => void;
}

export function StatisticsDateField({ label, value, maximum, onChange }: StatisticsDateFieldProps) {
  const [draft, setDraft] = useState<Date | null>(null);
  const colors = useTheme();
  const scheme = useColorScheme();
  const maximumDate = pickerDate(maximum);
  const clamped = value && value < maximum ? value : maximum;
  const close = () => setDraft(null);
  const select = (date: Date) => {
    onChange(calendarDate(date));
    close();
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${formatReadingDate(value)}`}
        onPress={() => setDraft(pickerDate(clamped))}
        style={({ pressed }) => [styles.trigger, { backgroundColor: colors.field, borderColor: pressed ? colors.accent : colors.fieldBorder }]}>
        <SymbolView name={icons.calendar} size={17} tintColor={colors.accent} aria-hidden />
        <Text style={[styles.date, { color: colors.text }]}>{formatShortReadingDate(value)} {value.slice(0, 4)}</Text>
      </Pressable>
      {draft && (Platform.OS === 'android' ? (
        <DateTimePicker value={draft} maximumDate={maximumDate} mode="date" presentation="dialog" accentColor={colors.accent}
          onValueChange={(_event, date) => select(date)} onDismiss={close}
          positiveButton={{ label: 'Elegir' }} negativeButton={{ label: 'Cancelar' }} />
      ) : (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <View style={styles.overlay}>
            <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.dialogHeading}>
                <SymbolView name={icons.calendar} size={22} tintColor={colors.accent} aria-hidden />
                <Text accessibilityRole="header" style={[styles.dialogTitle, { color: colors.text }]}>{label}</Text>
              </View>
              <DateTimePicker value={draft} maximumDate={maximumDate} mode="date" display="spinner"
                locale="es_PE" themeVariant={scheme === 'dark' ? 'dark' : 'light'} accentColor={colors.accent}
                onValueChange={(_event, date) => setDraft(date)} />
              <View style={styles.actions}>
                <View style={styles.action}><LibraryAction label="Cancelar" onPress={close} secondary /></View>
                <View style={styles.action}><LibraryAction label="Elegir" icon={icons.check} onPress={() => select(draft)} /></View>
              </View>
            </View>
          </View>
        </Modal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 120, gap: 6 },
  label: { fontSize: 13, fontWeight: '700' },
  trigger: { minHeight: 48, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 8 },
  date: { flex: 1, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  overlay: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.48)' },
  dialog: { width: '100%', maxWidth: 380, alignSelf: 'center', padding: 16, borderRadius: 20, borderWidth: 1, gap: 10 },
  dialogHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dialogTitle: { fontSize: 18, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flex: 1, minWidth: 106 },
});
