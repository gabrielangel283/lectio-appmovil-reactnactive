import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LibraryAction } from '@/components/add-book-button';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { useTheme } from '@/hooks/use-theme';
import {
  elapsedReadingMs, formatReadingClock, formatReadingDuration, parseReadingEndPage, parseReadingStartPage, POMODORO_MS,
  type ReadingDraft, sessionSeconds, type TimerBook, type TimerMode,
} from '@/utils/reading-timer';

const icons = {
  clock: { ios: 'stopwatch', android: 'timer', web: 'timer' },
  pomodoro: { ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' },
  book: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  page: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  discard: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
  alert: { ios: 'exclamationmark.circle', android: 'error_outline', web: 'error_outline' },
} as const satisfies Record<string, SymbolViewProps['name']>;

const timerModes = [
  { value: 'free', label: 'Libre', description: 'Sin límite', icon: icons.clock },
  { value: 'pomodoro', label: 'Pomodoro', description: '25 minutos', icon: icons.pomodoro },
] as const;

function PageInput({ label, value, onChange, totalPages, hint, validation, editable = true }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  totalPages: number;
  hint: string;
  validation: string | null;
  editable?: boolean;
}) {
  const colors = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={[styles.inputFrame, {
        backgroundColor: colors.field,
        borderColor: validation ? colors.error : focused ? colors.accent : colors.fieldBorder,
      }]}>
        <SymbolView name={icons.page} size={21} tintColor={colors.accent} aria-hidden />
        <TextInput
          accessibilityLabel={label} accessibilityHint={hint} aria-invalid={!!validation}
          inputMode="numeric" editable={editable} value={value} placeholder="—"
          placeholderTextColor={colors.textSecondary} onChangeText={onChange} maxLength={10} selectTextOnFocus
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[styles.input, { color: colors.text }]}
        />
        <Text style={[styles.pageLimit, { color: colors.textSecondary }]}>de {totalPages}</Text>
      </View>
      {validation ? (
        <Text accessibilityRole="alert" style={[styles.hint, { color: colors.error }]}>{validation}</Text>
      ) : (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text>
      )}
    </View>
  );
}

function Clock({ draft }: { draft: ReadingDraft }) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (draft.runningSince === null) return;
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [draft.runningSince]);

  const elapsed = elapsedReadingMs(draft, now);
  const pomodoro = draft.mode === 'pomodoro';
  const paused = draft.runningSince === null;
  const seconds = pomodoro ? Math.ceil((POMODORO_MS - elapsed) / 1000) : Math.floor(elapsed / 1000);
  const timeLabel = pomodoro ? 'Tiempo restante' : 'Tiempo transcurrido';
  const progress = Math.round(100 * elapsed / POMODORO_MS);

  return (
    <View style={[styles.clock, lectiioStyles.blueGradient]}>
      <View style={styles.clockHeader}>
        <View style={styles.inline}>
          <SymbolView name={pomodoro ? icons.pomodoro : icons.clock} size={20} tintColor={lectiioColors.ice} aria-hidden />
          <Text style={styles.clockMode}>{pomodoro ? 'Pomodoro' : 'Cronómetro libre'}</Text>
        </View>
        <View style={[styles.status, paused && styles.statusPaused]}>
          <SymbolView name={paused ? icons.pause : icons.play} size={13} tintColor={lectiioColors.white} aria-hidden />
          <Text style={styles.statusText}>{paused ? 'En pausa' : 'En curso'}</Text>
        </View>
      </View>
      <View style={styles.clockFace}>
        <Text
          accessibilityLabel={`${timeLabel}, ${formatReadingDuration(seconds)}`}
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45}
          style={[styles.time, seconds >= 3600 && styles.longTime]}>{formatReadingClock(seconds)}</Text>
        <Text style={styles.clockCaption} aria-hidden>{timeLabel}</Text>
      </View>
      <View style={styles.clockFooter}>
        {pomodoro && (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Progreso del Pomodoro"
            accessibilityValue={{ min: 0, max: 100, now: progress }} style={styles.track}>
            <View style={[styles.fill, { width: `${progress}%` }]} />
          </View>
        )}
        <View style={styles.inline}>
          <SymbolView name={icons.page} size={16} tintColor={lectiioColors.ice} aria-hidden />
          <Text style={styles.clockCaption}>Página inicial {draft.startPage}</Text>
        </View>
      </View>
    </View>
  );
}

function SessionSummary({ draft }: { draft: ReadingDraft }) {
  const colors = useTheme();
  return (
    <View style={[styles.summary, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
      <View style={styles.metric}>
        <SymbolView name={icons.clock} size={22} tintColor={colors.accent} aria-hidden />
        <Text style={[styles.hint, { color: colors.textSecondary }]}>Tiempo de lectura</Text>
        <Text style={[styles.metricValue, { color: colors.text }]}>{formatReadingDuration(sessionSeconds(draft.elapsedMs))}</Text>
      </View>
      <View style={styles.metric}>
        <SymbolView name={icons.page} size={22} tintColor={colors.accent} aria-hidden />
        <Text style={[styles.hint, { color: colors.textSecondary }]}>Página inicial</Text>
        <Text style={[styles.metricValue, { color: colors.text }]}>{draft.startPage}</Text>
      </View>
    </View>
  );
}

export function ReadingTimerModal({
  draft, setup, latestTotalPages, saving, error, onClose, onStart, onTogglePause, onStop, onSave, onDiscard,
  notificationsBlocked, onNotificationSettings,
}: {
  draft: ReadingDraft | null;
  setup: (TimerBook & { currentPage: number }) | null;
  latestTotalPages?: number;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onStart: (mode: TimerMode, startPage: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  onSave: (page: number) => void;
  onDiscard: () => void;
  notificationsBlocked: boolean;
  onNotificationSettings: () => void;
}) {
  const colors = useTheme();
  const [mode, setMode] = useState<TimerMode>('free');
  const [initialPage, setInitialPage] = useState(() => {
    const page = setup && setup.currentPage < (latestTotalPages ?? setup.totalPages) ? setup.currentPage : 0;
    return String(page);
  });
  const [finalPage, setFinalPage] = useState(draft?.submittedPage?.toString() ?? '');
  const [validation, setValidation] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const book = draft?.book ?? setup;
  if (!book) return null;
  const totalPages = latestTotalPages ?? book.totalPages;
  const invalidDraftStart = draft && draft.submittedPage === null && draft.startPage >= totalPages;

  function submitStart() {
    const page = parseReadingStartPage(initialPage, totalPages);
    if (page === null) {
      setValidation(`Ingresa una página inicial entre 0 y ${totalPages - 1}.`);
      return;
    }
    setValidation(null);
    onStart(mode, page);
  }

  function submitEnd(current: ReadingDraft) {
    const page = current.submittedPage ?? parseReadingEndPage(finalPage, current.startPage, totalPages);
    if (page === null) {
      setValidation(`La página final debe ser mayor que ${current.startPage} y llegar como máximo a ${totalPages}.`);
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
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{heading}</Text>
                <View style={styles.inline}>
                  <SymbolView name={icons.book} size={17} tintColor={colors.accent} aria-hidden />
                  <Text numberOfLines={2} style={[styles.bookTitle, { color: colors.textSecondary }]}>{book.title}</Text>
                </View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={draft ? 'Cerrar por ahora' : 'Cerrar'}
                onPress={onClose} disabled={saving}
                style={({ pressed }) => [styles.close, {
                  backgroundColor: pressed ? colors.backgroundSelected : colors.backgroundElement,
                  borderColor: colors.border, opacity: saving ? 0.5 : 1,
                }]}>
                <SymbolView name={icons.close} size={19} tintColor={colors.text} aria-hidden />
              </Pressable>
            </View>
            {!draft ? (
              <>
                <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Modo de lectura">
                  {timerModes.map((option) => (
                    <Pressable
                      accessibilityRole="radio" accessibilityState={{ checked: mode === option.value }}
                      key={option.value} onPress={() => setMode(option.value)}
                      style={({ pressed }) => [styles.option, {
                        borderColor: mode === option.value ? colors.accent : colors.border,
                        backgroundColor: mode === option.value || pressed ? colors.backgroundSelected : colors.backgroundElement,
                      }]}>
                      <View style={styles.optionHeader}>
                        <SymbolView name={option.icon} size={24} tintColor={colors.accent} aria-hidden />
                        <View style={[styles.radio, { borderColor: mode === option.value ? colors.accent : colors.fieldBorder }]}>
                          {mode === option.value && <View style={[styles.radioDot, { backgroundColor: colors.accent }]} />}
                        </View>
                      </View>
                      <Text style={[styles.label, { color: colors.text }]}>{option.label}</Text>
                      <Text style={[styles.hint, { color: colors.textSecondary }]}>{option.description}</Text>
                    </Pressable>
                  ))}
                </View>
                <PageInput label="Página inicial" value={initialPage} totalPages={totalPages} validation={validation}
                  hint="Usa 0 si aún no has completado la primera página."
                  onChange={(value) => { setInitialPage(value); setValidation(null); }} />
                <LibraryAction label="Iniciar lectura" icon={icons.play} onPress={submitStart} />
              </>
            ) : draft.finished ? (
              <>
                <SessionSummary draft={draft} />
                {invalidDraftStart ? (
                  <Text accessibilityRole="alert" style={[styles.hint, { color: colors.error }]}>
                    La página inicial debe ser anterior a la página {totalPages}. Descarta el borrador para empezar en otra página.
                  </Text>
                ) : (
                  <PageInput label="Página final" value={draft.submittedPage?.toString() ?? finalPage} totalPages={totalPages}
                    hint={draft.submittedPage === null
                      ? `Ingresa una página entre ${draft.startPage + 1} y ${totalPages}.`
                      : 'Se reintentará con esta página.'}
                    validation={validation} editable={!saving && draft.submittedPage === null && !confirmDiscard}
                    onChange={(value) => { setFinalPage(value); setValidation(null); }} />
                )}
                {error && <Text accessibilityRole="alert" style={[styles.hint, { color: colors.error }]}>{error}</Text>}
                <LibraryAction
                  label={saving && !confirmDiscard ? 'Guardando…' : draft.submittedPage === null ? 'Guardar sesión' : 'Reintentar'}
                  icon={draft.submittedPage === null ? icons.check : icons.retry}
                  onPress={() => submitEnd(draft)} disabled={saving || confirmDiscard || Boolean(invalidDraftStart)}
                />
              </>
            ) : (
              <>
                <Clock draft={draft} />
                {notificationsBlocked && (
                  <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                    <Text style={[styles.hint, { color: colors.textSecondary }]}>
                      Activa las notificaciones para ver el tiempo fuera de Lectiio.
                    </Text>
                    <LibraryAction label="Abrir ajustes" onPress={onNotificationSettings} disabled={saving} secondary />
                  </View>
                )}
                <View style={styles.options}>
                  <View style={styles.action}>
                    <LibraryAction label={draft.runningSince === null ? 'Reanudar' : 'Pausar'}
                      icon={draft.runningSince === null ? icons.play : icons.pause}
                      onPress={onTogglePause} disabled={confirmDiscard || saving} />
                  </View>
                  <View style={styles.action}>
                    <LibraryAction label="Detener" icon={icons.stop} onPress={onStop} disabled={confirmDiscard || saving} secondary />
                  </View>
                </View>
              </>
            )}
            {!draft?.finished && error && <Text accessibilityRole="alert" style={[styles.hint, { color: colors.error }]}>{error}</Text>}
            {confirmDiscard ? (
              <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <View style={styles.inline}>
                  <SymbolView name={icons.alert} size={21} tintColor={colors.error} aria-hidden />
                  <Text style={[styles.label, styles.bookTitle, { color: colors.text }]}>¿Descartar esta sesión?</Text>
                </View>
                <LibraryAction label="Conservar sesión" icon={icons.check} onPress={() => setConfirmDiscard(false)} disabled={saving} />
                <LibraryAction label={saving ? 'Descartando…' : 'Sí, descartar'} icon={icons.discard} onPress={onDiscard} disabled={saving} secondary />
              </View>
            ) : draft && (
              <Pressable accessibilityRole="button" onPress={() => setConfirmDiscard(true)} disabled={saving}
                style={({ pressed }) => [styles.discard, { opacity: pressed || saving ? 0.55 : 1 }]}>
                <SymbolView name={icons.discard} size={18} tintColor={colors.error} aria-hidden />
                <Text style={[styles.label, styles.shrink, { color: colors.error }]}>Descartar sesión</Text>
              </Pressable>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 540, alignSelf: 'center', padding: 20, paddingBottom: 32, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  headerCopy: { flex: 1, gap: 8 },
  heading: { fontSize: 28, fontWeight: '800' },
  bookTitle: { flexShrink: 1, fontSize: 15, lineHeight: 21 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 22 },
  label: { fontSize: 16, fontWeight: '700' },
  shrink: { flexShrink: 1 },
  hint: { fontSize: 14, lineHeight: 20 },
  panel: { padding: 16, borderWidth: 1, borderRadius: 20, gap: 10 },
  inputFrame: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 68, minHeight: 58, paddingVertical: 6, fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pageLimit: { flexShrink: 1, fontSize: 14, paddingVertical: 6, fontVariant: ['tabular-nums'] },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexGrow: 1, flexBasis: 124, padding: 14, borderWidth: 1, borderRadius: 18, gap: 4 },
  optionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4 },
  action: { flexGrow: 1, flexBasis: 124 },
  clock: { borderRadius: 24, padding: 18, gap: 16, overflow: 'hidden' },
  clockHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clockMode: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: lectiioColors.ice },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 9, backgroundColor: '#071C3766' },
  statusPaused: { backgroundColor: '#314052' },
  statusText: { color: lectiioColors.white, fontSize: 12, fontWeight: '700' },
  clockFace: { paddingVertical: 12, gap: 4, alignItems: 'center' },
  time: { width: '100%', textAlign: 'center', fontSize: 72, letterSpacing: -2, fontWeight: '800', fontVariant: ['tabular-nums'], color: lectiioColors.white },
  longTime: { fontSize: 46, letterSpacing: -1 },
  clockCaption: { color: lectiioColors.ice, fontSize: 14, fontWeight: '500', textAlign: 'center', flexShrink: 1 },
  clockFooter: { borderTopWidth: 1, borderColor: '#D7F0FF44', paddingTop: 14, gap: 14 },
  track: { height: 5, borderRadius: 4, backgroundColor: '#071C3770', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: lectiioColors.ice, borderRadius: 4 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, borderRadius: 20, borderWidth: 1, padding: 16 },
  metric: { flexGrow: 1, flexBasis: 106, gap: 4 },
  metricValue: { fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  discard: { minHeight: 44, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 8 },
});
