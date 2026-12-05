import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { LibraryAction } from '@/components/add-book-button';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';
import { calendarDate, pickerDate } from '@/utils/reading-period';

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
        style={({ pressed }) => [styles.trigger, { backgroundColor: colors.field, borderColor: colors.fieldBorder }, pressed && styles.pressed]}>
        <Text style={{ color: colors.text }}>{formatReadingDate(value)}</Text>
      </Pressable>
      {draft && (Platform.OS === 'android' ? (
        <DateTimePicker value={draft} maximumDate={maximumDate} mode="date" presentation="dialog"
          onValueChange={(_event, date) => select(date)} onDismiss={close}
          positiveButton={{ label: 'Elegir' }} negativeButton={{ label: 'Cancelar' }} />
      ) : (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <View style={styles.overlay}>
            <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.backgroundElement }]}>
              <Text accessibilityRole="header" style={[styles.dialogTitle, { color: colors.text }]}>{label}</Text>
              <DateTimePicker value={draft} maximumDate={maximumDate} mode="date" display="spinner"
                locale="es_PE" themeVariant={scheme === 'dark' ? 'dark' : 'light'}
                onValueChange={(_event, date) => setDraft(date)} />
              <LibraryAction label="Elegir" onPress={() => select(draft)} />
              <LibraryAction label="Cancelar" onPress={close} secondary />
            </View>
          </View>
        </Modal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 120, gap: 5 },
  label: { fontSize: 13, fontWeight: '700' },
  trigger: { minHeight: 48, borderWidth: 1, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  pressed: { opacity: 0.65 },
  overlay: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.48)' },
  dialog: { width: '100%', maxWidth: 380, alignSelf: 'center', padding: 16, borderRadius: 18, gap: 10 },
  dialogTitle: { fontSize: 18, fontWeight: '700' },
});
