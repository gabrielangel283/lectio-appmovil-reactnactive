import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { updateReading } from '@/api/library';
import { userBooksKey, type UserBook } from '@/api/user';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';

export function BookReview({ userId, entry }: { userId: number; entry: UserBook }) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const review = entry.review?.trim() || null;
  const nextReview = draft?.trim() || null;
  const removing = review !== null && nextReview === null;

  function closeEditor() {
    Keyboard.dismiss();
    setDraft(null);
    setError(null);
  }

  async function save() {
    if (submitting.current || draft === null || nextReview === review) return;
    submitting.current = true;
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Inicia sesión para guardar tu reseña.');
      const updated = await updateReading(entry.id, { review: nextReview }, token);
      if (token !== await getAccessToken()) return;
      const key = userBooksKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      if (token !== await getAccessToken()) return;
      queryClient.setQueryData<UserBook[]>([...key, null], (books) => books?.map((book) =>
        book.id === updated.id ? { ...book, review: updated.review } : book));
      void queryClient.invalidateQueries({ queryKey: key });
      closeEditor();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Tu reseña</Text>
      {draft === null ? (
        <>
          {review && <Text selectable style={[styles.review, { color: colors.text }]}>{review}</Text>}
          <LibraryAction label={review ? 'Editar reseña' : 'Agregar reseña'} onPress={() => setDraft(review ?? '')} secondary />
        </>
      ) : (
        <>
          <TextInput accessibilityLabel="Reseña del libro" placeholder="¿Qué te pareció el libro?"
            placeholderTextColor={colors.textSecondary} multiline editable={!saving} value={draft}
            onChangeText={(text) => { setDraft(text); setError(null); }}
            style={[styles.input, { color: colors.text, backgroundColor: colors.field, borderColor: colors.fieldBorder }]} />
          {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
          <View style={styles.actions}>
            <LibraryAction label={saving ? 'Guardando…' : removing ? 'Quitar reseña' : 'Guardar reseña'}
              disabled={saving || nextReview === review} onPress={() => void save()} />
            <LibraryAction label="Cancelar" disabled={saving} onPress={closeEditor} secondary />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { fontSize: 18, fontWeight: '700' },
  review: { fontSize: 15, lineHeight: 24 },
  input: { minHeight: 110, padding: 12, borderWidth: 1, borderRadius: 12, fontSize: 16, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
