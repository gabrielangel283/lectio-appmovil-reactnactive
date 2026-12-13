import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage } from '@/api';
import type { WeeklyReadingGoalActivity } from '@/api/reading-activity';
import type { ReadingGoalTarget } from '@/api/reading-period';
import { LibraryAction } from '@/components/add-book-button';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingRange, readingPages, scheduledWeeklyGoalLabel } from '@/utils/reading-period';

const presets = { daily: [10, 20, 30, 50], weekly: [50, 100, 150, 200] };
const modes = [
  { value: 'daily', label: 'Diaria', icon: icons.day },
  { value: 'weekly', label: 'Semanal', icon: icons.calendar },
] as const;
const maxPages = 2147483647;
export type ReadingGoalMode = (typeof modes)[number]['value'];

const white = { color: lectiioColors.white };
const onBlue = { color: lectiioColors.ice };

export function ReadingGoalEditor({
  initialMode, dailyGoal, dailyEffectiveDate, previousDailyGoal, weekly, onClose, onSaveDaily, onSaveWeekly,
}: {
  initialMode: ReadingGoalMode;
  dailyGoal: number;
  dailyEffectiveDate?: string;
  previousDailyGoal?: ReadingGoalTarget | null;
  weekly?: WeeklyReadingGoalActivity;
  onClose: () => void;
  onSaveDaily: (goal: number) => Promise<void>;
  onSaveWeekly: (goal: number | null) => Promise<void>;
}) {
  const colors = useTheme();
  const [mode, setMode] = useState(initialMode);
  const [drafts, setDrafts] = useState<Partial<Record<ReadingGoalMode, string>>>({});
  const [saving, setSaving] = useState(false);
  const [validation, setValidation] = useState<string>();
  const [error, setError] = useState<string>();
  const savingRef = useRef(false);

  const isWeekly = mode === 'weekly';
  const scheduled = weekly?.scheduled_goal;
  const current = isWeekly ? weekly?.current_goal?.weekly_page_goal ?? null : dailyGoal;
  const previous = isWeekly ? weekly?.previous_goal?.weekly_page_goal : previousDailyGoal?.daily_page_goal;
  const effectiveDate = isWeekly ? weekly?.current_goal?.effective_date : dailyEffectiveDate;
  const initialValue = isWeekly ? scheduled?.weekly_page_goal ?? current : current;
  const input = drafts[mode] ?? (initialValue === null ? '' : String(initialValue));
  const fieldLabel = isWeekly ? 'Páginas por semana' : 'Páginas por día';
  const chosen = Number(input);
  const unchanged = /^\d+$/.test(input.trim()) && (chosen === current || (isWeekly && chosen === scheduled?.weekly_page_goal));

  function selectMode(next: ReadingGoalMode) {
    Keyboard.dismiss();
    setMode(next);
    setValidation(undefined);
    setError(undefined);
  }

  function changeInput(value: string) {
    setDrafts((last) => ({ ...last, [mode]: value }));
    setValidation(undefined);
    setError(undefined);
  }

  function close() {
    if (!savingRef.current) onClose();
  }

  async function save(action: () => Promise<void>) {
    if (savingRef.current) return;
    Keyboard.dismiss();
    savingRef.current = true;
    setSaving(true);
    setValidation(undefined);
    setError(undefined);
    try {
      await action();
      onClose();
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function submit() {
    if (unchanged) return;
    if (!/^\d+$/.test(input.trim()) || chosen < 1 || chosen > maxPages) {
      setValidation('Ingresa un número entero entre 1 y 2 147 483 647.');
      return;
    }
    void save(() => isWeekly ? onSaveWeekly(chosen) : onSaveDaily(chosen));
  }

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'android'} behavior="padding">
          <ScrollView style={styles.screen} contentContainerStyle={styles.editor}
            keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
            <View style={styles.heading}>
              <View style={[styles.tile, { backgroundColor: colors.backgroundSelected }]}>
                <SymbolView name={icons.goal} size={23} tintColor={colors.accent} aria-hidden />
              </View>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Editar metas de lectura</Text>
            </View>
            {weekly && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de meta"
                style={[styles.modes, { borderColor: colors.border, backgroundColor: colors.field }]}>
                {modes.map(({ value, label, icon }) => {
                  const selected = mode === value;
                  const foreground = selected ? colors.accent : colors.textSecondary;
                  return (
                    <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }}
                      aria-checked={selected} disabled={saving} onPress={() => selectMode(value)}
                      style={({ pressed }) => [styles.mode, selected && { backgroundColor: colors.backgroundSelected }, pressed && styles.pressed]}>
                      <SymbolView name={icon} size={17} tintColor={foreground} aria-hidden />
                      <Text style={[styles.label, { color: selected ? colors.accent : colors.text }]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={[styles.summary, lectiioStyles.blueGradient]}>
              <View style={styles.summaryHeader}>
                <View style={[styles.tile, styles.summaryTile]}>
                  <SymbolView name={isWeekly ? icons.calendar : icons.day} size={22} tintColor={lectiioColors.white} aria-hidden />
                </View>
                <View style={styles.summaryText}>
                  <Text style={[styles.label, onBlue]}>Meta actual</Text>
                  <Text style={[styles.current, white]}>
                    {current === null ? 'Sin meta semanal' : readingPages(current)}
                  </Text>
                  {current !== null && effectiveDate && (
                    <Text style={[styles.copy, onBlue]}>
                      Desde el {formatReadingRange(effectiveDate, effectiveDate)}
                    </Text>
                  )}
                </View>
              </View>
              {previous != null && (
                <View style={styles.previous}>
                  <Text style={[styles.copy, onBlue]}>Meta anterior</Text>
                  <Text style={[styles.label, white]}>{readingPages(previous)}</Text>
                </View>
              )}
              {isWeekly && scheduled && (
                <View style={styles.timing}>
                  <SymbolView name={icons.time} size={16} tintColor={lectiioColors.ice} aria-hidden />
                  <Text style={[styles.copy, styles.infoCopy, white]}>{scheduledWeeklyGoalLabel(scheduled)}</Text>
                </View>
              )}
            </View>

            <View style={[styles.timing, { backgroundColor: colors.backgroundSelected }, styles.timingPanel]}>
              <SymbolView name={icons.time} size={17} tintColor={colors.accent} aria-hidden />
              <Text style={[styles.copy, styles.infoCopy, { color: colors.text }]}>
                {!isWeekly ? 'El cambio se aplica desde hoy.' : weekly?.current_goal
                  ? 'Los cambios se aplican el próximo lunes.'
                  : 'La primera meta cuenta las páginas que ya leíste desde el lunes.'}
              </Text>
            </View>
            <View style={[styles.form, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <Text nativeID="reading-goal-input-label" style={[styles.fieldLabel, { color: colors.text }]}>{fieldLabel}</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.field, borderColor: validation ? colors.error : colors.fieldBorder }]}>
                <SymbolView name={icons.pages} size={21} tintColor={colors.accent} aria-hidden />
                <TextInput
                  accessibilityLabel={fieldLabel}
                  accessibilityLabelledBy="reading-goal-input-label"
                  aria-invalid={Boolean(validation)}
                  value={input}
                  placeholder={isWeekly ? '100' : '20'}
                  placeholderTextColor={colors.textSecondary}
                  onChangeText={changeInput}
                  inputMode="numeric"
                  keyboardType="number-pad"
                  returnKeyType="done"
                  onSubmitEditing={submit}
                  editable={!saving}
                  style={[styles.input, { color: colors.text }]}
                />
              </View>
              <Text style={[styles.copy, { color: colors.textSecondary }]}>Metas sugeridas</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel="Metas sugeridas" style={styles.presets}>
                {presets[mode].map((value) => {
                  const selected = input === String(value);
                  return (
                    <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }}
                      aria-checked={selected} accessibilityLabel={`${readingPages(value)} ${isWeekly ? 'por semana' : 'por día'}`}
                      disabled={saving} onPress={() => { changeInput(String(value)); Keyboard.dismiss(); }}
                      style={({ pressed }) => [styles.preset, {
                        backgroundColor: selected ? colors.backgroundSelected : colors.backgroundElement,
                        borderColor: selected ? colors.accent : colors.border,
                      }, pressed && styles.pressed]}>
                      {selected && <SymbolView name={icons.check} size={14} tintColor={colors.accent} aria-hidden />}
                      <Text style={[styles.label, { color: selected ? colors.accent : colors.text }]}>{value}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {(validation || error) && (
              <Text accessibilityRole="alert" style={[styles.copy, { color: colors.error }]}>{validation || error}</Text>
            )}
            <View style={styles.actions}>
              <LibraryAction label={saving ? 'Guardando…' : 'Guardar meta'} icon={icons.check}
                onPress={submit} disabled={saving || unchanged} />
              {isWeekly && scheduled && (
                <LibraryAction label="Cancelar cambio programado" icon={icons.undo} onPress={() => void save(() => onSaveWeekly(current))}
                  secondary disabled={saving} />
              )}
              {isWeekly && current !== null && !(scheduled && scheduled.weekly_page_goal === null) && (
                <LibraryAction label="Programar desactivación" icon={icons.pause} onPress={() => void save(() => onSaveWeekly(null))}
                  secondary disabled={saving} />
              )}
              <LibraryAction label="Cerrar" icon={icons.close} onPress={close} secondary disabled={saving} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  editor: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 20, paddingBottom: 28, gap: 15 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 24, fontWeight: '800' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, borderWidth: 1, borderRadius: 14, padding: 4 },
  mode: { flexGrow: 1, flexBasis: '40%', minHeight: 44, padding: 6, borderRadius: 10, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  summary: { borderRadius: 18, padding: 14, gap: 11, overflow: 'hidden' },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  summaryText: { flex: 1, gap: 3 },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summaryTile: { backgroundColor: 'rgba(255, 255, 255, 0.17)' },
  current: { fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  previous: { borderTopWidth: 1, borderColor: 'rgba(255, 255, 255, 0.24)', paddingTop: 9, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  timing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timingPanel: { borderRadius: 12, padding: 10 },
  infoCopy: { flex: 1 },
  copy: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 14, fontWeight: '700' },
  fieldLabel: { fontSize: 15, fontWeight: '800' },
  form: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderWidth: 1, borderRadius: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 49, paddingVertical: 9, fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'] },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { flexBasis: '20%', flexGrow: 1, minHeight: 44, padding: 5, borderWidth: 1, borderRadius: 12, flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 8 },
  pressed: { opacity: 0.72 },
});
