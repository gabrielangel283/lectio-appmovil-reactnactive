import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { updateReading } from '@/api/library';
import { readingSessionsKey } from '@/api/sessions';
import { userBooksKey, type UserBook } from '@/api/user';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';
import { bookPageCountSchema } from '@/schemas/library-book';

const editIcon = { ios: 'pencil', android: 'edit', web: 'edit' } as const;

export function BookPageCount({ userId, entry }: { userId: number; entry: UserBook }) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const [input, setInput] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const total = entry.book.total_pages;
  const editing = input !== null;
  const parsed = editing ? bookPageCountSchema.safeParse(input) : null;
  const unchanged = parsed?.success === true && parsed.data === total;

  function cancel() {
    if (submitting.current) return;
    Keyboard.dismiss();
    setInput(null);
    setError(null);
  }

  async function save() {
    if (parsed === null || unchanged || submitting.current || !entry.can_edit_total_pages) return;
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa el número de páginas.');
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Inicia sesión para editar las páginas.');
      const updated = await updateReading(entry.id, { total_pages: parsed.data }, token);
      if (token !== await getAccessToken()) return;

      const key = userBooksKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      if (token !== await getAccessToken()) return;
      queryClient.setQueryData<UserBook[]>([...key, null], (books) =>
        books && [updated, ...books.filter((book) => book.id !== updated.id)],
      );
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: readingSessionsKey(userId, entry.id) });
      setInput(null);
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Páginas</Text>
          <Text style={[styles.value, { color: colors.text }]}>{total}</Text>
        </View>
        {entry.can_edit_total_pages && !editing && (
          <LibraryAction label="Editar páginas" icon={editIcon} onPress={() => setInput(String(total))} secondary />
        )}
      </View>
      {entry.can_edit_total_pages && editing && (
        <View style={styles.section}>
          <Text nativeID="book-page-count-label" style={[styles.label, { color: colors.text }]}>Nuevo total de páginas</Text>
          <TextInput accessibilityLabel="Nuevo total de páginas" accessibilityLabelledBy="book-page-count-label"
            aria-invalid={Boolean(error)} value={input} inputMode="numeric" keyboardType="number-pad"
            returnKeyType="done" editable={!saving} onSubmitEditing={() => void save()}
            onChangeText={(value) => { setInput(value); setError(null); }}
            style={[styles.input, { backgroundColor: colors.field, color: colors.text,
              borderColor: error ? colors.error : colors.fieldBorder }]} />
          {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
          <View style={styles.actions}>
            <View style={styles.action}>
              <LibraryAction label="Cancelar" onPress={cancel} disabled={saving} secondary />
            </View>
            <View style={styles.action}>
              <LibraryAction label={saving ? 'Guardando…' : 'Guardar páginas'} onPress={() => void save()}
                disabled={saving || unchanged} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  field: { gap: 5 },
  label: { fontSize: 13 },
  value: { fontSize: 15, lineHeight: 22 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1 },
});
