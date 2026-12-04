import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage, queryClient, type UserBook } from '@/api';
import { updateReading, type ReadingUpdate } from '@/api/library';
import { userBooksKey } from '@/api/user';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';

const stars = [1, 2, 3, 4, 5] as const;

export function BookRating({ userId, entry }: { userId: number; entry: UserBook }) {
  const colors = useTheme();
  const [confirming, setConfirming] = useState(false);
  const [selection, setSelection] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const value = selection ?? entry.rating;
  const isFinished = entry.status === 'finished';

  async function save(update: ReadingUpdate) {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token) return;
      const updated = await updateReading(entry.id, update, token);
      if (token !== await getAccessToken()) return;
      const key = userBooksKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      if (token !== await getAccessToken()) return;
      queryClient.setQueryData<UserBook[]>([...key, null], (books) =>
        books && [updated, ...books.filter((book) => book.id !== updated.id)],
      );
      void queryClient.invalidateQueries({ queryKey: key });
      setSelection(undefined);
      setConfirming(false);
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Tu calificación</Text>
      {isFinished ? (
        <>
          <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Calificación personal">
            {stars.map((star) => {
              const selected = star === value;
              const filled = star <= (value ?? 0);
              return (
                <Pressable
                  key={star}
                  accessibilityRole="radio"
                  accessibilityLabel={`${star} ${star === 1 ? 'estrella' : 'estrellas'} de 5`}
                  accessibilityState={{ checked: selected }}
                  aria-checked={selected}
                  disabled={saving}
                  onPress={() => { setSelection(star); setError(null); }}
                  style={[styles.star, { backgroundColor: selected ? colors.backgroundSelected : colors.backgroundElement }]}>
                  <SymbolView
                    name={filled ? { ios: 'star.fill', android: 'star', web: 'star' } : { ios: 'star', android: 'star_border', web: 'star_border' }}
                    size={24}
                    tintColor={filled ? colors.accent : colors.textSecondary}
                  />
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: colors.textSecondary }}>
            {entry.rating === null ? 'Sin calificación guardada' : `Calificación guardada: ${entry.rating} de 5`}
          </Text>
          {selection !== undefined && selection !== entry.rating && (
            <LibraryAction label={saving ? 'Guardando…' : 'Guardar calificación'} onPress={() => void save({ rating: selection })} disabled={saving} />
          )}
          {entry.rating !== null && (
            <LibraryAction label="Quitar calificación" onPress={() => void save({ rating: null })} disabled={saving} secondary />
          )}
        </>
      ) : (
        <>
          {entry.rating !== null && <Text style={{ color: colors.textSecondary }}>Calificación guardada: {entry.rating} de 5</Text>}
          {confirming ? (
            <>
              <Text style={{ color: colors.textSecondary }}>Tu progreso pasará al 100 % y el libro quedará en Leídos.</Text>
              <LibraryAction label={saving ? 'Guardando…' : 'Confirmar como leído'} onPress={() => void save({ status: 'finished' })} disabled={saving} />
              <LibraryAction label="Cancelar" onPress={() => { setConfirming(false); setError(null); }} disabled={saving} secondary />
            </>
          ) : (
            <LibraryAction label="Marcar como leído" onPress={() => setConfirming(true)} secondary />
          )}
        </>
      )}
      {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  heading: { fontSize: 16, fontWeight: '700' },
  stars: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  star: { minWidth: 44, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
