import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { useAuth } from '@/auth/provider';
import { LibraryAction } from '@/components/add-book-button';
import { NotesExportModal } from '@/components/notes-export-modal';
import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { useTheme } from '@/hooks/use-theme';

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
