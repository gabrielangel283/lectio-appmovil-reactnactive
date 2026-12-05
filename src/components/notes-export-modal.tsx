import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, useBooksForUser } from '@/api';
import { exportBookNotes, type NotesExportFormat } from '@/api/notes';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import { saveNotesExport } from '@/utils/save-notes-export';

export function NotesExportModal({ userId, onClose }: { userId: number; onClose: () => void }) {
  const colors = useTheme();
  const books = useBooksForUser(userId);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [format, setFormat] = useState<NotesExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const selected = books.data?.find((entry) => entry.id === selectedId);

  useEffect(() => () => request.current?.abort(), []);

  async function download(chosenFormat: NotesExportFormat) {
    if (!selected || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setFormat(chosenFormat);
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token || controller.signal.aborted) return;
      const file = await exportBookNotes(selected.id, chosenFormat, controller.signal);
      if (token !== await getAccessToken() || controller.signal.aborted) return;
      await saveNotesExport(file);
    } catch (failure) {
      if (!controller.signal.aborted) setError(getApiErrorMessage(failure));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setFormat(null);
    }
  }

  return (
    <Modal animationType="slide" onRequestClose={() => { if (!request.current) onClose(); }}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.content}>
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Exportar apuntes</Text>
          {books.isPending ? <LibraryFeedback title="Cargando biblioteca…" loading /> : books.isError ? (
            <LibraryError error={books.error} onRetry={() => void books.refetch()} retrying={books.isFetching} />
          ) : (
            <>
              <Text style={{ color: colors.textSecondary }}>Elige un libro para exportar sus citas, comentarios y páginas.</Text>
              <FlatList
                data={books.data}
                extraData={selectedId}
                keyExtractor={(entry) => String(entry.id)}
                contentContainerStyle={styles.list}
                ListEmptyComponent={<LibraryFeedback title="Aún no tienes libros en tu biblioteca." />}
                renderItem={({ item }) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected, disabled: format !== null }}
                      disabled={format !== null}
                      onPress={() => { setSelectedId(item.id); setError(null); }}
                      style={[styles.book, {
                        borderColor: isSelected ? colors.accent : colors.border,
                        backgroundColor: isSelected ? colors.backgroundSelected : colors.backgroundElement,
                      }]}>
                      <Text style={[styles.title, { color: colors.text }]}>{item.book.title}</Text>
                      <Text style={{ color: colors.textSecondary }}>{item.book.authors}</Text>
                    </Pressable>
                  );
                }}
              />
              {!!books.data?.length && (
                <View style={styles.actions}>
                  <LibraryAction label="Descargar Markdown" disabled={!selected || format !== null} onPress={() => void download('markdown')} secondary />
                  <LibraryAction label="Descargar PDF" disabled={!selected || format !== null} onPress={() => void download('pdf')} />
                  <Text style={{ color: colors.textSecondary }}>Las fotos quedan en Lectiio. El documento indica qué apuntes tienen un adjunto.</Text>
                </View>
              )}
            </>
          )}
          {format && (
            <View style={styles.progress} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.accent} />
              <Text style={{ color: colors.text }}>Preparando {format === 'pdf' ? 'PDF' : 'Markdown'}…</Text>
            </View>
          )}
          {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
          <LibraryAction label="Cerrar" onPress={onClose} disabled={format !== null} secondary />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, gap: 12 },
  heading: { fontSize: 26, fontWeight: '800' },
  list: { gap: 8 },
  book: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 3 },
  title: { fontSize: 16, fontWeight: '700' },
  actions: { gap: 8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
