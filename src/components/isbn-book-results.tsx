import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { findBooksByIsbn, type ExternalBook } from '@/api/books';
import { AddBookButton } from '@/components/add-book-button';
import { BookCover } from '@/components/book-cover';
import { LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';

export function IsbnBookResults({ isbn, userId, saving, saveError, onSave, onScan, onManual }: {
  isbn: string;
  userId: number;
  saving: boolean;
  saveError: string | null;
  onSave: (book: ExternalBook) => void;
  onScan: () => void;
  onManual: () => void;
}) {
  const colors = useTheme();
  const lookup = useQuery({
    queryKey: ['users', userId, 'isbn', isbn],
    queryFn: ({ signal }) => findBooksByIsbn(isbn, signal),
    networkMode: 'always',
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return (
    <View style={styles.results}>
      <Text style={[styles.isbn, { color: colors.textSecondary }]}>ISBN {isbn}</Text>
      {lookup.isFetching ? (
        <LibraryFeedback title="Buscando en Google Books…" loading />
      ) : lookup.error ? (
        <LibraryFeedback
          title="No se pudo buscar en Google Books"
          description={getApiErrorMessage(lookup.error)}
          actionLabel="Reintentar búsqueda"
          onAction={() => void lookup.refetch()}
        />
      ) : lookup.data?.length ? (
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Confirma la edición de tu libro</Text>
          {saveError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{saveError}</Text>}
          {lookup.data.map((book) => (
            <View key={book.external_id ?? book.isbn} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <View style={styles.book}>
                <BookCover url={book.cover_url} />
                <View style={styles.metadata}>
                  <Text style={[styles.title, { color: colors.text }]}>{book.title}</Text>
                  <Text style={{ color: colors.textSecondary }}>{book.authors}</Text>
                  <Text style={{ color: colors.textSecondary }}>{book.total_pages} páginas</Text>
                </View>
              </View>
              <AddBookButton label={saving ? 'Guardando…' : 'Confirmar y guardar'} onPress={() => onSave(book)} disabled={saving} />
            </View>
          ))}
        </>
      ) : (
        <LibraryFeedback title="No encontramos una edición para este ISBN" description="Puedes completar los datos del libro manualmente." />
      )}
      <AddBookButton label="Ingresar datos manualmente" onPress={onManual} disabled={saving} secondary />
      <AddBookButton label="Escanear otro código" onPress={onScan} disabled={saving} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  results: { gap: 14 },
  isbn: { fontSize: 14, fontVariant: ['tabular-nums'] },
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 14 },
  book: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metadata: { flex: 1, gap: 6 },
  title: { fontSize: 17, fontWeight: '700' },
});
