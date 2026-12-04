import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { useTheme } from '@/hooks/use-theme';

export function LibraryFeedback({
  title, description, loading = false, actionLabel, onAction, disabled = false,
}: {
  title: string;
  description?: string;
  loading?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
}) {
  const colors = useTheme();
  return (
    <View style={styles.container} accessibilityLiveRegion="polite" aria-live="polite">
      {loading && <ActivityIndicator color={colors.accent} accessibilityLabel="Cargando libros" />}
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {description && <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>}
      {onAction && actionLabel && (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          accessibilityState={{ disabled }}
          onPress={onAction}
          style={({ pressed }) => [styles.button, { backgroundColor: colors.button }, (pressed || disabled) && styles.dimmed]}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function LibraryError({ error, onRetry, retrying }: { error: unknown; onRetry: () => void; retrying: boolean }) {
  return (
    <LibraryFeedback
      title="No se pudieron cargar tus libros"
      description={getApiErrorMessage(error)}
      actionLabel={retrying ? 'Reintentando…' : 'Reintentar'}
      onAction={onRetry}
      disabled={retrying}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 24, alignItems: 'center', gap: 12 },
  title: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  button: { minHeight: 44, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  dimmed: { opacity: 0.65 },
});
