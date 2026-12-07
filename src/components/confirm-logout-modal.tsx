import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { useAuth } from '@/auth/provider';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';

export function ConfirmLogoutModal({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuth();
  const colors = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  function cancel() {
    if (!submitting.current) onClose();
  }

  async function confirm() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await signOut();
      onClose();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={cancel}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>¿Cerrar sesión?</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>Tendrás que iniciar sesión de nuevo para acceder a tu biblioteca.</Text>
          {error && <Text accessibilityRole="alert" style={[styles.message, { color: colors.error }]}>{error}</Text>}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy }}
              disabled={busy}
              onPress={() => void confirm()}
              style={({ pressed }) => [styles.confirm, { borderColor: colors.error, opacity: pressed || busy ? 0.65 : 1 }]}>
              <Text style={[styles.confirmLabel, { color: colors.error }]}>{busy ? 'Cerrando sesión…' : 'Confirmar cierre de sesión'}</Text>
            </Pressable>
            <LibraryAction label="Cancelar" onPress={cancel} disabled={busy} secondary />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(7, 18, 34, 0.62)' },
  dialog: { width: '100%', maxWidth: 360, padding: 20, gap: 10, borderWidth: 1, borderRadius: 20 },
  title: { fontSize: 21, fontWeight: '800' },
  message: { fontSize: 14, lineHeight: 21 },
  actions: { gap: 8, marginTop: 6 },
  confirm: { minHeight: 48, borderWidth: 1, borderRadius: 14, justifyContent: 'center', padding: 12 },
  confirmLabel: { textAlign: 'center', fontSize: 15, fontWeight: '700' },
});
