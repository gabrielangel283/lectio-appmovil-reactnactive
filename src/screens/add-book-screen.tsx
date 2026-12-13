import { useMutation } from '@tanstack/react-query';
import type { PermissionResponse } from 'expo';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useNavigation } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, queryClient, type UserBook } from '@/api';
import { addLibraryBook, type NewLibraryBook } from '@/api/library';
import { readingActivityKey } from '@/api/reading-activity';
import { readingPeriodsKey } from '@/api/reading-period';
import { userBooksKey } from '@/api/user';
import { useAuth } from '@/auth/provider';
import { getAccessToken } from '@/auth/token-store';
import { AddBookButton } from '@/components/add-book-button';
import { CatalogBookSearch } from '@/components/catalog-book-search';
import { IsbnBookResults } from '@/components/isbn-book-results';
import { IsbnScanner } from '@/components/isbn-scanner';
import { LibraryFeedback } from '@/components/library-feedback';
import { ManualBookForm } from '@/components/manual-book-form';
import { lectiioColors } from '@/constants/lectiio';
import { useTheme } from '@/hooks/use-theme';

const icons = {
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  scan: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  manual: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' },
  camera: { ios: 'camera', android: 'photo_camera', web: 'photo_camera' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
} as const;

type Step =
  | { name: 'choose' | 'permission' | 'camera' }
  | { name: 'camera-denied'; canAskAgain: boolean; settingsError?: boolean }
  | { name: 'manual' | 'lookup' | 'search'; isbn: string }
  | { name: 'camera-unavailable'; reason: string };

function scannerStep({ granted, canAskAgain }: PermissionResponse): Step {
  return granted ? { name: 'camera' } : { name: 'camera-denied', canAskAgain };
}

function BookEntryOption({ label, description, icon, primary = false, onPress }: {
  label: string;
  description: string;
  icon: SymbolViewProps['name'];
  primary?: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  const iconColor = primary ? lectiioColors.deepBlue : colors.accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={description}
      onPress={onPress}
      style={({ pressed }) => [styles.option, {
        backgroundColor: primary ? lectiioColors.deepBlue : pressed ? colors.backgroundSelected : colors.backgroundElement,
        borderColor: primary ? lectiioColors.deepBlue : pressed ? colors.accent : colors.border,
        opacity: primary && pressed ? 0.8 : 1,
      }]}>
      <View style={[styles.optionIcon, { backgroundColor: primary ? lectiioColors.ice : colors.backgroundSelected }]}>
        <SymbolView name={icon} size={24} tintColor={iconColor} aria-hidden />
      </View>
      <View style={styles.optionCopy}>
        <Text style={[styles.optionLabel, { color: primary ? lectiioColors.white : colors.text }]}>{label}</Text>
        <Text style={[styles.optionDescription, { color: primary ? lectiioColors.ice : colors.textSecondary }]}>{description}</Text>
      </View>
      <SymbolView name={icons.next} size={18} tintColor={primary ? lectiioColors.ice : colors.accent} aria-hidden />
    </Pressable>
  );
}

export default function AddBookScreen() {
  const { user } = useAuth();
  return user ? <AddBook key={user.id} userId={user.id} /> : null;
}

function AddBook({ userId }: { userId: number }) {
  const colors = useTheme();
  const navigation = useNavigation();
  const [, requestCameraPermission, getCameraPermission] = useCameraPermissions({ get: false });
  const [step, setStep] = useState<Step>({ name: 'choose' });
  const actionInFlight = useRef(false);

  useEffect(() => {
    if (step.name !== 'camera-denied' || Platform.OS === 'web') return;

    let active = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !navigation.isFocused()) return;
      void getCameraPermission().then((permission) => {
        if (!active || AppState.currentState !== 'active' || !navigation.isFocused()) return;
        setStep((current) => current.name === 'camera-denied' &&
          (permission.granted || current.canAskAgain !== permission.canAskAgain) ? scannerStep(permission) : current);
      }).catch(() => {
        // Conserva las opciones de recuperación si falla la consulta al volver a la app.
      });
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [getCameraPermission, navigation, step.name]);

  const saveBook = useMutation({
    networkMode: 'always',
    mutationFn: async (input: NewLibraryBook) => {
      const token = await getAccessToken();
      if (!token || !navigation.isFocused()) return;

      const entry = await addLibraryBook(input, token);
      if (token !== await getAccessToken()) return;

      const key = userBooksKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      if (token !== await getAccessToken()) return;

      queryClient.setQueryData<UserBook[]>([...key, null], (books) =>
        books && [entry, ...books.filter((book) => book.id !== entry.id)],
      );
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: readingActivityKey(userId) });
      void queryClient.invalidateQueries({ queryKey: readingPeriodsKey(userId) });
      if (navigation.isFocused()) {
        router.replace({ pathname: '/biblioteca/[userBookId]', params: { userBookId: entry.id } });
      }
    },
  });
  const saving = saveBook.isPending;
  const saveError = saveBook.isError ? getApiErrorMessage(saveBook.error) : null;
  const returnsToLibrary = step.name === 'choose' || step.name === 'permission';
  const needsSettings = step.name === 'camera-denied' && !step.canAskAgain && Platform.OS !== 'web';

  function goTo(next: Step) {
    saveBook.reset();
    setStep(next);
  }

  function openManual(isbn = '') {
    Keyboard.dismiss();
    goTo({ name: 'manual', isbn });
  }

  function openSearch(isbn = '') {
    goTo({ name: 'search', isbn });
  }

  async function startScanner() {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    goTo({ name: 'permission' });
    try {
      if (Platform.OS === 'web' && !await CameraView.isAvailableAsync()) {
        throw new Error('Cámara no disponible');
      }
      if (!navigation.isFocused()) return;
      let permission = await getCameraPermission();
      if (!navigation.isFocused()) return;
      if (!permission.granted && permission.canAskAgain) {
        permission = await requestCameraPermission();
      }
      if (navigation.isFocused()) goTo(scannerStep(permission));
    } catch {
      if (navigation.isFocused()) {
        goTo({ name: 'camera-unavailable', reason: 'La cámara no está disponible en este dispositivo.' });
      }
    } finally {
      actionInFlight.current = false;
    }
  }

  async function openCameraSettings() {
    try {
      await Linking.openSettings();
    } catch {
      if (navigation.isFocused()) {
        setStep((current) => current.name === 'camera-denied' ? { ...current, settingsError: true } : current);
      }
    }
  }

  async function save(input: NewLibraryBook) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    Keyboard.dismiss();
    try {
      await saveBook.mutateAsync(input);
    } catch {
      // La mutación expone el error para que el usuario pueda reintentar.
    } finally {
      actionInFlight.current = false;
    }
  }

  function back() {
    if (step.name !== 'permission' && actionInFlight.current) return;
    if (returnsToLibrary) {
      router.dismissTo('/biblioteca');
    } else {
      Keyboard.dismiss();
      goTo({ name: 'choose' });
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'android'} behavior="padding">
        <ScrollView
          key={step.name}
          style={styles.screen}
          contentContainerStyle={styles.content}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
          keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={back}
            style={({ pressed }) => [styles.back, { opacity: pressed || saving ? 0.65 : 1 }]}>
            <View style={[styles.backIcon, { backgroundColor: colors.backgroundSelected }]}>
              <SymbolView name={icons.back} size={18} tintColor={colors.accent} aria-hidden />
            </View>
            <Text style={[styles.backLabel, { color: colors.accent }]}>{returnsToLibrary ? 'Volver a Biblioteca' : 'Volver a las opciones'}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Agregar libro</Text>

          {step.name === 'choose' && (
            <>
              <View style={styles.options}>
                <BookEntryOption
                  label="Escanear código de barras"
                  description="Busca el libro con el ISBN de la contraportada."
                  icon={icons.scan}
                  primary
                  onPress={() => void startScanner()}
                />
                <BookEntryOption
                  label="Buscar por título o autor"
                  description="Encuentra el libro en el catálogo."
                  icon={icons.search}
                  onPress={() => openSearch()}
                />
                <BookEntryOption
                  label="Ingresar datos manualmente"
                  description="Escribe el título, el autor y el número de páginas."
                  icon={icons.manual}
                  onPress={() => openManual()}
                />
              </View>
              <View aria-hidden style={[styles.illustrationPanel, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
                <Image
                  source={require('../../assets/images/add-book-illustration.webp')}
                  contentFit="contain"
                  accessible={false}
                  accessibilityLabel=""
                  style={styles.illustration}
                />
              </View>
            </>
          )}

          {step.name === 'manual' && (
            <ManualBookForm isbn={step.isbn} saving={saving} error={saveError} onSave={(book) => save({ source: 'manual', book })} />
          )}

          {step.name === 'search' && (
            <CatalogBookSearch
              scannedIsbn={step.isbn}
              saving={saving}
              saveError={saveError}
              onSave={(book, pagesEnteredManually) => void save({ source: 'catalog', book, pagesEnteredManually })}
              onManual={() => openManual(step.isbn)}
            />
          )}

          {step.name === 'permission' && <LibraryFeedback title="Abriendo la cámara…" loading />}

          {step.name === 'camera-denied' && (
            <View style={styles.options}>
              <LibraryFeedback
                title="Permite el acceso a la cámara"
                description={Platform.OS === 'web' ? 'Puedes habilitar la cámara en los permisos de este sitio.'
                  : needsSettings ? 'Activa el permiso Cámara desde los ajustes de la aplicación.'
                    : 'Lectio necesita acceso a la cámara para escanear el código de barras del libro.'}
              />
              <AddBookButton
                label={needsSettings ? 'Abrir ajustes' : 'Permitir cámara'}
                icon={needsSettings ? icons.settings : icons.camera}
                onPress={() => void (needsSettings ? openCameraSettings() : startScanner())}
              />
              {step.settingsError && (
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  No se pudieron abrir los ajustes. Puedes activar la cámara desde los ajustes del teléfono.
                </Text>
              )}
              <AddBookButton label="Buscar por título o autor" icon={icons.search} onPress={() => openSearch()} secondary />
              <AddBookButton label="Ingresar datos manualmente" icon={icons.manual} onPress={() => openManual()} secondary />
            </View>
          )}

          {step.name === 'camera-unavailable' && (
            <View style={styles.options}>
              <LibraryFeedback title="No se pudo abrir la cámara" description={step.reason} />
              <AddBookButton label="Buscar por título o autor" icon={icons.search} onPress={() => openSearch()} />
              <AddBookButton label="Ingresar datos manualmente" icon={icons.manual} onPress={() => openManual()} secondary />
            </View>
          )}

          {step.name === 'camera' && (
            <IsbnScanner
              onIsbn={(isbn) => goTo({ name: 'lookup', isbn })}
              onSearch={() => openSearch()}
              onManual={() => openManual()}
            />
          )}

          {step.name === 'lookup' && (
            <IsbnBookResults
              isbn={step.isbn}
              userId={userId}
              saving={saving}
              saveError={saveError}
              onSave={(book, pagesEnteredManually) => void save({ source: 'catalog', book, pagesEnteredManually })}
              onScan={() => void startScanner()}
              onSearch={() => openSearch(step.isbn)}
              onManual={() => openManual(step.isbn)}
            />
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, gap: 20 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 8, paddingRight: 12 },
  backIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  backLabel: { fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 32, fontWeight: '800' },
  options: { gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 14, minHeight: 88 },
  optionIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  optionCopy: { flex: 1, minWidth: 0, gap: 4 },
  optionLabel: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  optionDescription: { fontSize: 13, lineHeight: 18 },
  illustrationPanel: { width: '100%', aspectRatio: 1.65, maxHeight: 250, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  illustration: { width: '86%', height: '82%' },
});
