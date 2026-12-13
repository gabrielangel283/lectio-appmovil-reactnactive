import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage } from '@/api';
import { LibraryAction } from '@/components/add-book-button';
import { statisticsIcons as icons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';

const presets = [10, 20, 30, 50];
const pagesFormat = new Intl.NumberFormat('es-PE');
const editIcon = { ios: 'pencil', android: 'edit', web: 'edit' } as const;

function GoalEditor({ goal, onClose, onSave }: {
  goal: number;
  onClose: () => void;
  onSave: (goal: number) => Promise<void>;
}) {
  const colors = useTheme();
  const [input, setInput] = useState(String(goal));
  const [saving, setSaving] = useState(false);
  const [validation, setValidation] = useState<string>();
  const [error, setError] = useState<string>();
  const savingRef = useRef(false);
  const chosen = Number(input);

  function changeInput(value: string) {
    setInput(value);
    setValidation(undefined);
    setError(undefined);
  }

  function close() {
    if (!savingRef.current) onClose();
  }

  async function submit() {
    if (savingRef.current) return;
    if (!/^\d+$/.test(input.trim()) || chosen < 1 || chosen > 2147483647) {
      setValidation('Ingresa un número entero entre 1 y 2 147 483 647.');
      return;
    }

    Keyboard.dismiss();
    savingRef.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await onSave(chosen);
      onClose();
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'android'} behavior="padding">
          <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.editor}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
            <View style={[styles.tile, { backgroundColor: colors.backgroundSelected }]}>
              <SymbolView name={icons.goal} size={23} tintColor={colors.accent} aria-hidden />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Cambiar meta diaria</Text>
            <Text style={[styles.copy, { color: colors.textSecondary }]}>El cambio se aplica desde hoy.</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Metas sugeridas" style={styles.presets}>
              {presets.map((value) => {
                const selected = input === String(value);
                return (
                  <Pressable key={value} onPress={() => { changeInput(String(value)); Keyboard.dismiss(); }}
                    disabled={saving} accessibilityRole="radio" accessibilityLabel={`${value} páginas por día`}
                    accessibilityState={{ checked: selected, disabled: saving }} aria-checked={selected}
                    style={({ pressed }) => [styles.preset, {
                      backgroundColor: selected ? colors.backgroundSelected : colors.backgroundElement,
                      borderColor: selected ? colors.accent : colors.border,
                    }, pressed && styles.pressed]}>
                    <Text style={[styles.label, { color: selected ? colors.accent : colors.text }]}>{value}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.field}>
              <Text nativeID="daily-goal-input-label" style={[styles.label, { color: colors.text }]}>Páginas por día</Text>
              <TextInput
                accessibilityLabel="Páginas por día"
                accessibilityLabelledBy="daily-goal-input-label"
                aria-invalid={Boolean(validation)}
                value={input}
                onChangeText={changeInput}
                inputMode="numeric"
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
                editable={!saving}
                style={[styles.input, { color: colors.text, backgroundColor: colors.field,
                  borderColor: validation ? colors.error : colors.fieldBorder }]}
              />
              {(validation || error) && (
                <Text accessibilityRole="alert" style={[styles.copy, { color: colors.error }]}>{validation || error}</Text>
              )}
            </View>
            <View style={styles.actions}>
              <View style={styles.action}><LibraryAction label="Cancelar" onPress={close} secondary disabled={saving} /></View>
              <View style={styles.action}>
                <LibraryAction label={saving ? 'Guardando…' : 'Guardar meta'} onPress={() => void submit()} disabled={saving} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function HomeReadingGoal({ goal, pages, loading, onSave }: {
  goal: number;
  pages: number | undefined;
  loading: boolean;
  onSave: (goal: number) => Promise<void>;
}) {
  const colors = useTheme();
  const [editing, setEditing] = useState(false);
  const reached = pages !== undefined && pages >= goal;
  const goalAmount = `${pagesFormat.format(goal)} ${goal === 1 ? 'página' : 'páginas'}`;
  const amount = pages === undefined ? `${goalAmount} al día` : `${pagesFormat.format(pages)} de ${goalAmount} hoy`;

  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.tile, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={reached ? icons.check : icons.goal} size={21} tintColor={colors.accent} aria-hidden />
        </View>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.headingText, { color: colors.text }]}>Meta diaria</Text>
          <Text style={[styles.copy, { color: colors.textSecondary }]}>{amount}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cambiar meta" onPress={() => setEditing(true)}
          style={({ pressed }) => [styles.edit, { borderColor: colors.border }, pressed && styles.pressed]}>
          <SymbolView name={editIcon} size={14} tintColor={colors.accent} aria-hidden />
          <Text style={[styles.label, { color: colors.accent }]}>Cambiar meta</Text>
        </Pressable>
      </View>
      {pages === undefined ? (
        <Text style={[styles.copy, { color: colors.textSecondary }]}>
          {loading ? 'Cargando el avance de hoy…' : 'No se pudo cargar el avance de hoy.'}
        </Text>
      ) : (
        <>
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Progreso de la meta diaria"
            accessibilityValue={{ min: 0, max: goal, now: Math.min(pages, goal), text: amount }}
            style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
            <View style={[styles.fill, { width: `${Math.min(1, pages / goal) * 100}%`, backgroundColor: colors.accent }]} />
          </View>
          {reached && (
            <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.label, { color: colors.accent }]}>Meta cumplida</Text>
          )}
        </>
      )}
      {editing && <GoalEditor goal={goal} onClose={() => setEditing(false)} onSave={onSave} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 18, padding: 13, gap: 10, marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  tile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, minWidth: 108, gap: 1 },
  headingText: { fontSize: 17, fontWeight: '800' },
  edit: { minHeight: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontSize: 13, fontWeight: '700' },
  copy: { fontSize: 13, lineHeight: 19 },
  track: { height: 8, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  pressed: { opacity: 0.72 },
  editor: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 22, gap: 14 },
  title: { fontSize: 24, fontWeight: '800' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { flexBasis: '20%', flexGrow: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 7 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderRadius: 12, fontSize: 17 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flex: 1, minWidth: 120 },
});
