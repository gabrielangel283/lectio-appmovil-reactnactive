import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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

function AddPasswordForm({ email, onClose, onSaved, onUncertain }: {
  email: string;
  onClose: () => void;
  onSaved: (status: PasswordStatus) => void;
  onUncertain: () => Promise<void>;
}) {
  const colors = useTheme();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState({ password: false, confirmation: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const active = useRef(true);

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
    const parsed = addPasswordSchema.safeParse({ password, confirmation });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message])));
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setErrors({});
    try {
      const token = await getAccessToken();
      if (!token || controller.signal.aborted) return;
      const status = await confirmGooglePassword(parsed.data.password, token, controller.signal);
      if (active.current && !controller.signal.aborted && status) {
        setPassword('');
        setConfirmation('');
        onSaved(status);
      }
    } catch (failure) {
      if (!active.current || controller.signal.aborted) return;
      setErrors({ server: getApiErrorMessage(failure) });
      await onUncertain();
    } finally {
      request.current = null;
      if (active.current) setBusy(false);
    }
  }

  function close() {
    request.current?.abort();
    setPassword('');
    setConfirmation('');
    onClose();
  }

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <SymbolView name={lockIcon} size={32} tintColor={colors.accent} aria-hidden />
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Agregar contraseña</Text>
            <Text style={[styles.copy, { color: colors.textSecondary }]}>Podrás ingresar con {email} y tu nueva contraseña. También podrás seguir usando Google.</Text>
            {(['password', 'confirmation'] as const).map((field) => {
              const label = field === 'password' ? 'Nueva contraseña' : 'Confirmar contraseña';
              return (
                <View key={field} style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
                  <View style={[styles.inputRow, { backgroundColor: colors.field, borderColor: errors[field] ? colors.error : colors.fieldBorder }]}>
                    <TextInput accessibilityLabel={label} aria-invalid={!!errors[field]}
                      value={field === 'password' ? password : confirmation} secureTextEntry={!visible[field]}
                      editable={!busy} autoCapitalize="none" autoCorrect={false} autoComplete="new-password"
                      onChangeText={(value) => {
                        (field === 'password' ? setPassword : setConfirmation)(value);
                        setErrors({});
                      }} style={[styles.input, { color: colors.text }]} />
                    <Pressable accessibilityRole="button" accessibilityLabel={`${visible[field] ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`}
                      disabled={busy} onPress={() => setVisible((current) => ({ ...current, [field]: !current[field] }))}
                      style={styles.eye}>
                      <SymbolView name={visible[field] ? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
                        : { ios: 'eye', android: 'visibility', web: 'visibility' }} size={21} tintColor={colors.accent} aria-hidden />
                    </Pressable>
                  </View>
                  {errors[field] && <Text accessibilityRole="alert" style={[styles.copy, { color: colors.error }]}>{errors[field]}</Text>}
                </View>
              );
            })}
            <Text style={[styles.copy, { color: colors.textSecondary }]}>Usa al menos 8 caracteres. Confirma con la cuenta de Google vinculada a tu perfil.</Text>
            {errors.server && <Text accessibilityRole="alert" style={[styles.copy, { color: colors.error }]}>{errors.server}</Text>}
            <LibraryAction label={busy ? 'Verificando y guardando…' : 'Confirmar con Google y guardar'}
              icon={lockIcon} disabled={busy} onPress={() => void submit()} />
            <LibraryAction label="Cancelar" onPress={close} secondary />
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
          <SymbolView name={lockIcon} size={23} tintColor={colors.accent} aria-hidden />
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
  title: { fontSize: 26, fontWeight: '800' },
  form: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 24, gap: 18 },
  field: { gap: 8 },
  inputRow: { borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 14, fontSize: 16 },
  eye: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
