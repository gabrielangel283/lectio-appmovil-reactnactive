import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { removeLibraryBook } from '@/api/library';
import { readingActivityKey, type ReadingActivity } from '@/api/reading-activity';
import { readingPeriodsKey, type ReadingPeriod } from '@/api/reading-period';
import { userBooksKey, type UserBook } from '@/api/user';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';

const removeIcon = { ios: 'xmark', android: 'close', web: 'close' } as const;

export function RemoveLibraryBookModal({ entry, userId, onClose }: {
  entry: UserBook;
  userId: number;
  onClose: () => void;
}) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    if (!submitting.current) onClose();
  }

  async function confirm() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Inicia sesión para quitar el libro.');
      await removeLibraryBook(entry.id, token);
      if (token !== await getAccessToken()) return;

      const books = { queryKey: userBooksKey(userId) };
      const activity = { queryKey: readingActivityKey(userId) };
      const periods = { queryKey: readingPeriodsKey(userId) };
      const queries: { queryKey: QueryKey }[] = [books, activity, periods];
      await Promise.all(queries.map((query) => queryClient.cancelQueries(query)));
      if (token !== await getAccessToken()) return;

      queryClient.setQueriesData<UserBook[]>(books, (data) => data?.filter((book) => book.id !== entry.id));
      queryClient.setQueryData<ReadingActivity>(activity.queryKey, (data) => data && ({
        ...data,
        recent_sessions: data.recent_sessions.map((session) => session.user_book_id === entry.id
          ? { ...session, in_library: false } : session),
      }));
      queryClient.setQueriesData<ReadingPeriod>(periods, (data) => data && ({
        ...data,
        top_books: data.top_books.map((book) => book.user_book_id === entry.id ? { ...book, in_library: false } : book),
      }));
      void Promise.all(queries.map((query) => queryClient.invalidateQueries(query)));
      onClose();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <View style={styles.overlay}>
        <View role="alertdialog" aria-modal accessibilityViewIsModal aria-labelledby="remove-library-book-title"
          style={[styles.dialog, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <View style={styles.heading}>
            <View style={[styles.icon, { backgroundColor: colors.field, borderColor: colors.border }]}>
              <SymbolView name={{ ios: 'books.vertical', android: 'auto_stories', web: 'auto_stories' }}
                size={21} tintColor={colors.error} aria-hidden />
            </View>
            <Text nativeID="remove-library-book-title" accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}>¿Quitar de tu biblioteca?</Text>
          </View>
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            Quitarás «{entry.book.title}» de tu lista. Se conservarán el libro, tu progreso y tus apuntes.
          </Text>
          {error && <Text accessibilityRole="alert" style={[styles.message, { color: colors.error }]}>{error}</Text>}
          <View style={styles.actions}>
            <LibraryAction label="Cancelar" disabled={busy} onPress={cancel} secondary />
            <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy}
              onPress={() => void confirm()}
              style={({ pressed }) => [styles.confirm, { backgroundColor: colors.error }, (pressed || busy) && styles.dimmed]}>
              <SymbolView name={removeIcon} size={16} tintColor={colors.backgroundElement} aria-hidden />
              <Text style={[styles.confirmLabel, { color: colors.backgroundElement }]}>{busy ? 'Quitando…' : 'Quitar libro'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(7, 18, 34, 0.62)' },
  dialog: { width: '100%', maxWidth: 380, padding: 18, gap: 12, borderWidth: 1, borderRadius: 20 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 20, fontWeight: '800' },
  message: { fontSize: 14, lineHeight: 21 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  confirm: { minHeight: 48, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 14 },
  confirmLabel: { flexShrink: 1, fontSize: 15, fontWeight: '700' },
  dimmed: { opacity: 0.65 },
});
