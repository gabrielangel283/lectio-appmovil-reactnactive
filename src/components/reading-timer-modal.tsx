import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';
import {
  elapsedReadingMs, formatReadingClock, formatReadingDuration, parsePage, POMODORO_MS,
  type ReadingDraft, sessionSeconds, type TimerBook, type TimerMode,
} from '@/utils/reading-timer';

const timerModes = [
  { value: 'free', label: 'Libre', description: 'Cronómetro' },
  { value: 'pomodoro', label: 'Pomodoro', description: '25 minutos' },
] as const;

function PageInput({ label, value, onChange, editable = true }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}) {
  const colors = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label} inputMode="numeric" editable={editable} value={value}
        onChangeText={onChange} maxLength={10} selectTextOnFocus
        style={[styles.input, { color: colors.text, backgroundColor: colors.field, borderColor: colors.fieldBorder }]}
      />
    </View>
  );
}

function Clock({ draft }: { draft: ReadingDraft }) {
  const colors = useTheme();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (draft.runningSince === null) return;
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [draft.runningSince]);

  const elapsed = elapsedReadingMs(draft, now);
  const seconds = draft.mode === 'pomodoro' ? Math.ceil((POMODORO_MS - elapsed) / 1000) : Math.floor(elapsed / 1000);
  const mode = draft.mode === 'pomodoro' ? 'Pomodoro' : 'Cronómetro libre';
  const state = draft.runningSince === null ? ' · En pausa' : '';

  return (
    <View style={[styles.clock, { backgroundColor: colors.backgroundSelected }]}>
      <Text style={[styles.label, { color: colors.text }]}>{mode}{state}</Text>
      <Text
        accessibilityLabel={`${draft.mode === 'pomodoro' ? 'Tiempo restante' : 'Tiempo transcurrido'}, ${formatReadingDuration(seconds)}`}
        style={[styles.time, { color: colors.accent }]}>{formatReadingClock(seconds)}</Text>
      <Text style={{ color: colors.textSecondary }}>Página inicial {draft.startPage}</Text>
    </View>
  );
}

export function ReadingTimerModal({
  draft, setup, saving, error, onClose, onStart, onTogglePause, onStop, onSave, onDiscard,
}: {
  draft: ReadingDraft | null;
  setup: (TimerBook & { currentPage: number }) | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onStart: (mode: TimerMode, startPage: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  onSave: (page: number) => void;
  onDiscard: () => void;
}) {
  const colors = useTheme();
  const [mode, setMode] = useState<TimerMode>('free');
  const [initialPage, setInitialPage] = useState(String(setup?.currentPage ?? 0));
  const [finalPage, setFinalPage] = useState(draft?.submittedPage?.toString() ?? '');
  const [validation, setValidation] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const book = draft?.book ?? setup;
  if (!book) return null;

  function submitStart(totalPages: number) {
    const page = parsePage(initialPage, 0, totalPages);
    if (page === null) {
      setValidation(`Ingresa una página inicial entre 0 y ${totalPages}.`);
      return;
    }
    setValidation(null);
    onStart(mode, page);
  }

  function submitEnd(current: ReadingDraft) {
    const page = current.submittedPage ?? parsePage(finalPage, current.startPage, current.book.totalPages);
    if (page === null) {
      setValidation(`Ingresa una página entre ${current.startPage} y ${current.book.totalPages}.`);
      return;
    }
    setValidation(null);
    onSave(page);
  }

  const heading = draft?.finished ? '¿En qué página te quedaste?' : draft ? 'Sesión de lectura' : 'Iniciar sesión de lectura';

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{heading}</Text>
            <Text style={[styles.copy, { color: colors.textSecondary }]}>{book.title}</Text>
            {!draft ? (
              <>
                <View style={styles.options} accessibilityRole="radiogroup">
                  {timerModes.map((option) => (
                    <Pressable
                      accessibilityRole="radio" accessibilityState={{ checked: mode === option.value }}
                      key={option.value} onPress={() => setMode(option.value)}
                      style={[styles.option, {
                        borderColor: mode === option.value ? colors.accent : colors.border,
                        backgroundColor: mode === option.value ? colors.backgroundSelected : colors.backgroundElement,
                      }]}>
                      <Text style={[styles.label, { color: colors.text }]}>{option.label}</Text>
                      <Text style={{ color: colors.textSecondary }}>{option.description}</Text>
                    </Pressable>
                  ))}
                </View>
                <PageInput label="Página inicial" value={initialPage} onChange={(value) => { setInitialPage(value); setValidation(null); }} />
                <Text style={{ color: colors.textSecondary }}>Usa 0 si aún no has completado la primera página.</Text>
                <LibraryAction label="Iniciar" onPress={() => submitStart(book.totalPages)} />
              </>
            ) : draft.finished ? (
              <>
                <Text style={[styles.copy, { color: colors.text }]}>Tiempo de lectura {formatReadingDuration(sessionSeconds(draft.elapsedMs))}</Text>
                <PageInput label="Página final" value={draft.submittedPage?.toString() ?? finalPage}
                  editable={!saving && draft.submittedPage === null && !confirmDiscard}
                  onChange={(value) => { setFinalPage(value); setValidation(null); }} />
                <Text style={{ color: colors.textSecondary }}>Desde la página {draft.startPage} hasta la {book.totalPages}.</Text>
                <LibraryAction
                  label={saving && !confirmDiscard ? 'Guardando…' : draft.submittedPage === null ? 'Guardar sesión' : 'Reintentar'}
                  onPress={() => submitEnd(draft)} disabled={saving || confirmDiscard}
                />
              </>
            ) : (
              <>
                <Clock draft={draft} />
                <LibraryAction label="Detener" onPress={onStop} disabled={confirmDiscard || saving} />
                <LibraryAction label={draft.runningSince === null ? 'Reanudar' : 'Pausar'}
                  onPress={onTogglePause} disabled={confirmDiscard || saving} secondary />
              </>
            )}
            {(validation || error) && <Text accessibilityRole="alert" style={{ color: colors.error }}>{validation || error}</Text>}
            {confirmDiscard ? (
              <View style={styles.field}>
                <Text style={{ color: colors.text }}>¿Descartar esta sesión?</Text>
                <LibraryAction label={saving ? 'Descartando…' : 'Sí, descartar'} onPress={onDiscard} disabled={saving} secondary />
                <LibraryAction label="Conservar sesión" onPress={() => setConfirmDiscard(false)} disabled={saving} secondary />
              </View>
            ) : draft && (
              <LibraryAction label="Descartar sesión" onPress={() => setConfirmDiscard(true)} disabled={saving} secondary />
            )}
            <LibraryAction label={draft ? 'Cerrar por ahora' : 'Cerrar'} onPress={onClose} disabled={saving} secondary />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 24, gap: 16 },
  heading: { fontSize: 26, fontWeight: '800' },
  copy: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 15, fontWeight: '700' },
  field: { gap: 8 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 14, fontSize: 17 },
  options: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, padding: 14, borderWidth: 1, borderRadius: 14, gap: 4 },
  clock: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12, borderRadius: 18, gap: 8 },
  time: { fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
