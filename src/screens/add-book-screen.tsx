import { useMutation } from '@tanstack/react-query';
import type { PermissionResponse } from 'expo';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useNavigation } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, queryClient, type UserBook } from '@/api';
import { addLibraryBook, type NewLibraryBook } from '@/api/library';
import { userBooksKey } from '@/api/user';
import { useAuth } from '@/auth/provider';
import { getAccessToken } from '@/auth/token-store';
import { AddBookButton } from '@/components/add-book-button';
import { IsbnBookResults } from '@/components/isbn-book-results';
import { IsbnScanner } from '@/components/isbn-scanner';
import { LibraryFeedback } from '@/components/library-feedback';
import { ManualBookForm } from '@/components/manual-book-form';
import { useTheme } from '@/hooks/use-theme';

type Step =
  | { name: 'choose' | 'permission' | 'camera' }
  | { name: 'camera-denied'; canAskAgain: boolean; settingsError?: boolean }
  | { name: 'manual' | 'lookup'; isbn: string }
  | { name: 'camera-unavailable'; reason: string };

function scannerStep({ granted, canAskAgain }: PermissionResponse): Step {
  return granted ? { name: 'camera' } : { name: 'camera-denied', canAskAgain };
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
    goTo({ name: 'manual', isbn });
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
      goTo({ name: 'choose' });
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView key={step.name} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={back}
            style={({ pressed }) => [styles.back, { opacity: pressed || saving ? 0.65 : 1 }]}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={20} tintColor={colors.accent} />
            <Text style={[styles.backLabel, { color: colors.accent }]}>{returnsToLibrary ? 'Volver a Biblioteca' : 'Volver a las opciones'}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Agregar libro</Text>
          {step.name === 'choose' && (
            <View style={styles.options}>
              <AddBookButton label="Escanear código de barras" onPress={() => void startScanner()} />
              <AddBookButton label="Ingresar datos manualmente" onPress={() => openManual()} secondary />
            </View>
          )}
          {step.name === 'manual' && (
            <ManualBookForm isbn={step.isbn} saving={saving} error={saveError} onSave={(book) => save({ source: 'manual', book })} />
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
                onPress={() => void (needsSettings ? openCameraSettings() : startScanner())}
              />
              {step.settingsError && (
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  No se pudieron abrir los ajustes. Puedes activar la cámara desde los ajustes del teléfono.
                </Text>
              )}
              <AddBookButton label="Ingresar datos manualmente" onPress={() => openManual()} secondary />
            </View>
          )}
          {step.name === 'camera-unavailable' && (
            <LibraryFeedback title="No se pudo abrir la cámara" description={step.reason} actionLabel="Ingresar datos manualmente" onAction={() => openManual()} />
          )}
          {step.name === 'camera' && (
            <IsbnScanner onIsbn={(isbn) => goTo({ name: 'lookup', isbn })} onManual={() => openManual()} />
          )}
          {step.name === 'lookup' && (
            <IsbnBookResults
              isbn={step.isbn}
              userId={userId}
              saving={saving}
              saveError={saveError}
              onSave={(book) => void save({ source: 'google', book })}
              onScan={() => void startScanner()}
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
  backLabel: { fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 28, fontWeight: '800' },
  options: { gap: 12 },
});
