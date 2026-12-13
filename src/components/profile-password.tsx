import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getPasswordStatus, type PasswordStatus, type User } from '@/api/auth';
import { getApiErrorMessage } from '@/api/errors';
import { confirmGooglePassword } from '@/auth/add-password';
import { canUseGoogleSignIn } from '@/auth/social-auth';
import { getAccessToken, subscribeToSession } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';
import { addPasswordSchema } from '@/schemas/add-password';

const lockIcon = { ios: 'lock', android: 'lock', web: 'lock' } as const;
const accountIcon = { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } as const;
const validIcon = { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } as const;
const errorIcon = { ios: 'exclamationmark.circle', android: 'error_outline', web: 'error_outline' } as const;
const showIcon = { ios: 'eye', android: 'visibility', web: 'visibility' } as const;
const hideIcon = { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' } as const;

type PasswordInput = ComponentRef<typeof TextInput>;

function PasswordField({ label, value, inputRef, disabled, error, hint, validMessage, onChangeText, onNext }: {
  label: string;
  value: string;
  inputRef: Ref<PasswordInput>;
  disabled: boolean;
  error?: string;
  hint?: string;
  validMessage?: string;
  onChangeText: (value: string) => void;
  onNext?: () => void;
}) {
  const colors = useTheme();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const message = error ?? validMessage ?? hint;
  const feedbackColor = error ? colors.error : validMessage ? colors.accent : colors.textSecondary;
  const borderColor = error ? colors.error : focused || validMessage ? colors.accent : colors.fieldBorder;

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={[styles.inputRow, { backgroundColor: colors.field, borderColor }]}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          aria-invalid={!!error}
          value={value}
          secureTextEntry={!visible}
          editable={!disabled}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          returnKeyType={onNext ? 'next' : 'done'}
          submitBehavior={onNext ? 'submit' : 'blurAndSubmit'}
          onSubmitEditing={onNext}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={onChangeText}
          style={[styles.input, { color: colors.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${visible ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`}
          disabled={disabled}
          onPress={() => setVisible((current) => !current)}
          style={({ pressed }) => [styles.eye, pressed && { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={visible ? hideIcon : showIcon} size={21} tintColor={colors.accent} aria-hidden />
        </Pressable>
      </View>
      {message && (
        <View style={styles.feedback}>
          {(error || validMessage) && (
            <SymbolView name={error ? errorIcon : validIcon} size={16} tintColor={feedbackColor} aria-hidden />
          )}
          <Text
            accessibilityRole={error ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            aria-live="polite"
            style={[styles.feedbackText, { color: feedbackColor }]}>
            {message}
          </Text>
        </View>
      )}
    </View>
  );
}

function AddPasswordForm({ email, onClose, onSaved, onUncertain }: {
  email: string;
  onClose: () => void;
  onSaved: (status: PasswordStatus) => void;
  onUncertain: () => Promise<void>;
}) {
  const colors = useTheme();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<PasswordInput>(null);
  const confirmationInput = useRef<PasswordInput>(null);
  const request = useRef<AbortController | null>(null);
  const active = useRef(true);
  const validation = addPasswordSchema.safeParse({ password, confirmation });
  const issues = validation.error?.issues;
  const passwordIssue = issues?.find((issue) => issue.path[0] === 'password')?.message;
  const passwordError = password.length > 0 || attemptedSubmit ? passwordIssue : undefined;
  const confirmationError = confirmation.length > 0
    ? issues?.find((issue) => issue.path[0] === 'confirmation')?.message
    : attemptedSubmit ? 'Repite la contraseña.' : undefined;

  useEffect(() => {
    active.current = true;
    const unsubscribe = subscribeToSession(() => {
      request.current?.abort();
      setPassword('');
      setConfirmation('');
      onClose();
    });
    return () => {
      active.current = false;
      request.current?.abort();
      unsubscribe();
    };
  }, [onClose]);

  async function submit() {
    if (request.current) return;
    setAttemptedSubmit(true);
    if (!validation.success) {
      const firstInvalidInput = passwordIssue ? passwordInput : confirmationInput;
      firstInvalidInput.current?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setServerError(null);
    Keyboard.dismiss();
    try {
      const token = await getAccessToken();
      if (!token || controller.signal.aborted) return;
      const status = await confirmGooglePassword(validation.data.password, token, controller.signal);
      if (active.current && !controller.signal.aborted && status) {
        setPassword('');
        setConfirmation('');
        onSaved(status);
      }
    } catch (failure) {
      if (!active.current || controller.signal.aborted) return;
      setServerError(getApiErrorMessage(failure));
      await onUncertain();
    } finally {
      request.current = null;
      if (active.current) setBusy(false);
    }
  }

  function close() {
    request.current?.abort();
    Keyboard.dismiss();
    setPassword('');
    setConfirmation('');
    onClose();
  }

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'android'} behavior="padding">
          <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.form}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
            keyboardShouldPersistTaps="handled">
            <View style={styles.intro}>
              <View style={[styles.iconBadge, { backgroundColor: colors.backgroundSelected }]}>
                <SymbolView name={lockIcon} size={27} tintColor={colors.accent} aria-hidden />
              </View>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Agregar contraseña</Text>
              <Text style={[styles.copy, { color: colors.textSecondary }]}>
                Podrás iniciar sesión con tu correo y contraseña o seguir usando Google.
              </Text>
            </View>

            <View style={[styles.formCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={[styles.account, { backgroundColor: colors.field }]}>
                <SymbolView name={accountIcon} size={19} tintColor={colors.accent} aria-hidden />
                <Text style={[styles.accountEmail, { color: colors.text }]}>{email}</Text>
              </View>
              <PasswordField
                label="Nueva contraseña"
                value={password}
                inputRef={passwordInput}
                disabled={busy}
                error={passwordError}
                hint="Usa al menos 8 caracteres."
                validMessage={password.length > 0 && !passwordError ? 'Cumple los requisitos.' : undefined}
                onNext={() => confirmationInput.current?.focus()}
                onChangeText={(value) => {
                  setPassword(value);
                  setServerError(null);
                }}
              />
              <PasswordField
                label="Confirmar contraseña"
                value={confirmation}
                inputRef={confirmationInput}
                disabled={busy}
                error={confirmationError}
                validMessage={confirmation.length > 0 && !confirmationError ? 'Las contraseñas coinciden.' : undefined}
                onChangeText={(value) => {
                  setConfirmation(value);
                  setServerError(null);
                }}
              />
            </View>

            <View style={styles.actions}>
              {serverError && (
                <View style={[styles.serverAlert, { borderColor: colors.error, backgroundColor: colors.backgroundElement }]}>
                  <SymbolView name={errorIcon} size={18} tintColor={colors.error} aria-hidden />
                  <Text accessibilityRole="alert" accessibilityLiveRegion="polite" aria-live="polite"
                    style={[styles.feedbackText, { color: colors.error }]}>{serverError}</Text>
                </View>
              )}
              <Text style={[styles.copy, { color: colors.textSecondary }]}>
                Confirma con la cuenta de Google vinculada a tu perfil para guardar.
              </Text>
              <LibraryAction label={busy ? 'Verificando y guardando…' : 'Confirmar con Google y guardar'}
                icon={lockIcon} disabled={busy} onPress={() => void submit()} />
              <LibraryAction label="Cancelar" onPress={close} secondary />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function ProfilePassword({ user, disabled }: { user: User; disabled: boolean }) {
  const colors = useTheme();
  const focused = useIsFocused();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const queryKey = ['users', user.id, 'password'] as const;
  const status = useQuery({
    queryKey,
    enabled: focused,
    staleTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Inicia sesión para consultar la seguridad de tu cuenta.');
      return getPasswordStatus(token, signal);
    },
  });
  useFocusEffect(useCallback(() => close, [close]));

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Seguridad</Text>
      <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <View style={styles.cardHeading}>
          <View style={[styles.iconBadge, styles.cardIcon, { backgroundColor: colors.backgroundSelected }]}>
            <SymbolView name={lockIcon} size={21} tintColor={colors.accent} aria-hidden />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>{status.data?.has_password ? 'Contraseña configurada' : 'Contraseña'}</Text>
        </View>
        {status.isPending && !status.error && <Text style={[styles.copy, { color: colors.textSecondary }]}>Consultando seguridad…</Text>}
        {status.error && <>
          <Text accessibilityRole="alert" style={[styles.copy, { color: colors.error }]}>{getApiErrorMessage(status.error)}</Text>
          <LibraryAction label="Reintentar" onPress={() => void status.refetch()} disabled={status.isFetching || disabled} secondary />
        </>}
        {success && <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.text }]}>Contraseña agregada. Ya puedes ingresar con tu correo y contraseña.</Text>}
        {status.data?.can_add_password && !status.error && <>
          <Text style={[styles.copy, { color: colors.textSecondary }]}>Agrega una contraseña para ingresar también con tu correo.</Text>
          {!canUseGoogleSignIn() && <Text style={[styles.copy, { color: colors.textSecondary }]}>Para confirmar con Google, abre la aplicación nativa de Lectio.</Text>}
          <LibraryAction label="Agregar contraseña" icon={lockIcon}
            onPress={() => { void status.refetch(); setOpen(true); }} disabled={disabled || !canUseGoogleSignIn()} />
        </>}
        {status.data && !status.data.has_password && !status.data.can_add_password && <Text style={[styles.copy, { color: colors.textSecondary }]}>Esta opción está disponible para cuentas vinculadas a Google.</Text>}
      </View>
      {open && focused && !disabled && !status.data?.has_password && <AddPasswordForm email={user.email} onClose={close}
        onSaved={(updated) => {
          client.setQueryData(queryKey, updated);
          setSuccess(true);
          close();
        }} onUncertain={async () => {
          const refreshed = await status.refetch();
          if (refreshed.data?.has_password) close();
        }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  section: { marginTop: 24 },
  heading: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  cardHeading: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  label: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  copy: { fontSize: 14, lineHeight: 21 },
  title: { fontSize: 28, fontWeight: '800' },
  form: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 20 },
  intro: { gap: 8 },
  iconBadge: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardIcon: { width: 40, height: 40, borderRadius: 12 },
  formCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 16 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12 },
  accountEmail: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  field: { gap: 8 },
  inputRow: { borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 14, fontSize: 16 },
  eye: { minWidth: 48, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  feedbackText: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
  actions: { gap: 10 },
  serverAlert: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderWidth: 1, borderRadius: 12 },
});
