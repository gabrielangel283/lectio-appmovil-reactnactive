import { useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { useAuth } from '@/auth/provider';
import { LibraryAction } from '@/components/add-book-button';
import { NotesExportModal } from '@/components/notes-export-modal';
import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { useTheme } from '@/hooks/use-theme';

function CameraPermission({ disabled }: { disabled: boolean }) {
  const colors = useTheme();
  const [, requestPermission, getPermission] = useCameraPermissions({ get: false });
  const [permission, setPermission] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [sitePermissionTarget, setSitePermissionTarget] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const refreshPending = useRef(false);
  const isWeb = Platform.OS === 'web';
  const granted = permission?.granted ?? false;
  const managedInSettings = granted || permission?.canAskAgain === false;

  const readPermission = useCallback(async () => {
    if (Platform.OS !== 'android') return getPermission();
    const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (granted) return { granted: true, canAskAgain: true };
    const response = await getPermission();
    return { granted: false, canAskAgain: response.granted || response.canAskAgain };
  }, [getPermission]);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
      refreshPending.current = true;
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      // Un retorno a primer plano puede llegar mientras todavía se resuelve una consulta.
      do {
        refreshPending.current = false;
        try {
          const result = await readPermission();
          if (refreshPending.current) continue;
          setPermission(result);
          setSitePermissionTarget((target) => target === result.granted ? null : target);
          setReadFailed(false);
        } catch {
          setReadFailed(true);
        }
      } while (refreshPending.current);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [readPermission]);

  useFocusEffect(useCallback(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    const focusSubscription = Platform.OS === 'android' ? AppState.addEventListener('focus', () => void refresh()) : undefined;
    return () => {
      subscription?.remove();
      focusSubscription?.remove();
    };
  }, [refresh]));

  async function changePermission(enable: boolean) {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true);
    setSitePermissionTarget(null);
    setError(null);
    try {
      if (!enable || permission?.canAskAgain === false) {
        if (isWeb) setSitePermissionTarget(enable);
        else await Linking.openSettings();
      } else {
        const result = await requestPermission();
        setPermission(result);
        setReadFailed(false);
        if (isWeb && !result.granted) setSitePermissionTarget(true);
        if (!isWeb) refreshPending.current = true;
      }
    } catch {
      setError(!enable || permission?.canAskAgain === false
        ? 'No se pudieron abrir los ajustes. Cambia el permiso de cámara desde los ajustes del teléfono.'
        : 'No se pudo solicitar el acceso a la cámara. Inténtalo de nuevo.');
    } finally {
      inFlight.current = false;
      if (refreshPending.current) void refresh();
      else setBusy(false);
    }
  }

  const status = busy ? 'Comprobando permiso…' : readFailed ? 'No se pudo consultar el permiso' : permission === null ? 'Comprobando permiso…'
    : granted ? 'Permitido' : 'Sin permiso';
  const hint = managedInSettings ? (isWeb ? 'Cambia el permiso en los ajustes de este sitio' : 'Abre los ajustes de la aplicación')
    : 'Solicita acceso a la cámara';
  const unavailable = !isWeb && (permission === null || readFailed);

  return (
    <View style={styles.permissions}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Permisos</Text>
      <View style={[styles.permissionCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <View style={styles.permissionRow}>
          <View style={[styles.goalIcon, { backgroundColor: colors.backgroundSelected }]} aria-hidden>
            <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={23} tintColor={colors.accent} />
          </View>
          <View style={styles.goalCopy}>
            <Text style={[styles.permissionLabel, { color: colors.text }]}>Acceso a la cámara</Text>
            <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.goalLabel, { color: colors.textSecondary }]}>{status}</Text>
          </View>
          <Switch accessibilityLabel="Acceso a la cámara" accessibilityHint={hint} value={granted}
            disabled={disabled || busy || unavailable} onValueChange={(enable) => void changePermission(enable)}
            trackColor={{ false: colors.fieldBorder, true: colors.button }} />
        </View>
        {sitePermissionTarget !== null && (
          <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.goalLabel, { color: colors.textSecondary }]}>
            Cambia el permiso de cámara en los ajustes de este sitio y vuelve a comprobarlo.
          </Text>
        )}
        {error && <Text accessibilityRole="alert" style={[styles.goalLabel, { color: colors.error }]}>{error}</Text>}
        {(!granted || readFailed || sitePermissionTarget !== null) && (
          <LibraryAction label="Comprobar permiso" disabled={disabled || busy} onPress={() => { setError(null); void refresh(); }} secondary />
        )}
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useTheme();
  const { user, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const submitting = useRef(false);
  const initials = user?.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const textColor = { color: colors.text };
  const secondaryColor = { color: colors.textSecondary };
  const surface = { backgroundColor: colors.backgroundElement, borderColor: colors.border };

  async function closeSession() {
    if (submitting.current) return;
    submitting.current = true;
    setIsSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setIsSigningOut(false);
    }
  }

  return (
    <SectionScreen {...mainSections.perfil}>
      <View style={[styles.identity, surface]}>
        <View style={[styles.avatar, { backgroundColor: colors.backgroundSelected }]} aria-hidden>
          <Text style={[styles.initials, { color: colors.accent }]}>{initials}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.name, textColor]}>{user?.name}</Text>
        <Text selectable style={[styles.email, secondaryColor]}>{user?.email}</Text>
      </View>

      <Text accessibilityRole="header" style={[styles.heading, textColor]}>Mi lectura</Text>
      <View style={[styles.goal, surface]}>
        <View style={[styles.goalIcon, { backgroundColor: colors.backgroundSelected }]} aria-hidden>
          <SymbolView name={{ ios: 'book', android: 'auto_stories', web: 'auto_stories' }} size={23} tintColor={colors.accent} />
        </View>
        <View style={styles.goalCopy}>
          <Text style={[styles.goalLabel, secondaryColor]}>Meta diaria</Text>
          <Text style={[styles.goalValue, textColor]}>{user?.daily_page_goal} páginas</Text>
        </View>
      </View>

      <CameraPermission disabled={isSigningOut} />

      {user && (
        <View style={styles.export}>
          <LibraryAction
            label="Exportar apuntes"
            icon={{ ios: 'square.and.arrow.down', android: 'download', web: 'download' }}
            onPress={() => setShowExport(true)}
            disabled={isSigningOut}
            secondary
          />
          {showExport && <NotesExportModal key={user.id} userId={user.id} onClose={() => setShowExport(false)} />}
        </View>
      )}

      {error && <Text accessibilityRole="alert" style={[styles.error, { color: colors.error }]}>{error}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión"
        accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
        disabled={isSigningOut}
        onPress={() => void closeSession()}
        style={({ pressed }) => [styles.signOut, { borderColor: colors.error }, (pressed || isSigningOut) && styles.pressed]}>
        {isSigningOut ? (
          <ActivityIndicator color={colors.error} />
        ) : (
          <SymbolView name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} size={21} tintColor={colors.error} />
        )}
        <Text style={[styles.signOutText, { color: colors.error }]}>
          {isSigningOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </Text>
      </Pressable>
    </SectionScreen>
  );
}

const styles = StyleSheet.create({
  identity: {
    alignItems: 'center',
    padding: 24,
    borderWidth: 1,
    borderRadius: 24,
    gap: 8,
    marginBottom: 28,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  initials: { fontSize: 28, fontWeight: '800' },
  name: { fontSize: 23, fontWeight: '700', textAlign: 'center' },
  email: { fontSize: 14, textAlign: 'center' },
  heading: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
  },
  goalIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  goalCopy: { flex: 1, gap: 4 },
  goalLabel: { fontSize: 14 },
  goalValue: { fontSize: 18, fontWeight: '600' },
  permissions: { marginTop: 24 },
  permissionCard: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  permissionLabel: { fontSize: 15, fontWeight: '700' },
  export: { marginTop: 16 },
  error: { fontSize: 14, lineHeight: 20, marginTop: 20 },
  signOut: {
    marginTop: 28,
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 56,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  signOutText: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  pressed: { opacity: 0.65 },
});
