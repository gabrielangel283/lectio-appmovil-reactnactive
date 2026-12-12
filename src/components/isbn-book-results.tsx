import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { findBooksByIsbn, type ExternalBook, type IsbnLookupBook } from '@/api/books';
import { AddBookButton } from '@/components/add-book-button';
import { BookCover } from '@/components/book-cover';
import { LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import { bookPageCountSchema } from '@/schemas/library-book';

function IsbnBookCard({ book, saving, onSave }: {
  book: IsbnLookupBook;
  saving: boolean;
  onSave: (book: ExternalBook) => void;
}) {
  const colors = useTheme();
  const [pageInput, setPageInput] = useState('');
  const parsed = bookPageCountSchema.safeParse(pageInput);
  const totalPages = book.total_pages ?? parsed.data;
  const pageError = pageInput.length > 0 ? parsed.error?.issues[0]?.message : undefined;

  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.book}>
        <BookCover url={book.cover_url} />
        <View style={styles.metadata}>
          <Text style={[styles.title, { color: colors.text }]}>{book.title}</Text>
          <Text style={{ color: colors.textSecondary }}>{book.authors}</Text>
          {book.total_pages !== null && (
            <Text style={{ color: colors.textSecondary }}>{book.total_pages} páginas</Text>
          )}
        </View>
      </View>
      {book.total_pages === null && (
        <View style={styles.metadata}>
          <Text style={{ color: colors.text }}>Número de páginas</Text>
          <TextInput
            accessibilityLabel="Número de páginas"
            aria-invalid={!!pageError}
            editable={!saving}
            inputMode="numeric"
            value={pageInput}
            onChangeText={setPageInput}
            style={[styles.pages, {
              color: colors.text,
              backgroundColor: colors.field,
              borderColor: pageError ? colors.error : colors.fieldBorder,
            }]}
          />
          {pageError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{pageError}</Text>}
        </View>
      )}
      <AddBookButton
        label={saving ? 'Guardando…' : 'Confirmar y guardar'}
        disabled={saving || totalPages === undefined}
        onPress={() => {
          if (totalPages !== undefined) onSave({ ...book, total_pages: totalPages });
        }}
      />
    </View>
  );
}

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
        <LibraryFeedback title="Buscando el ISBN…" loading />
      ) : lookup.error ? (
        <LibraryFeedback
          title="No se pudo buscar el ISBN"
          description={getApiErrorMessage(lookup.error)}
          actionLabel="Reintentar búsqueda"
          onAction={() => void lookup.refetch()}
        />
      ) : lookup.data?.length ? (
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Confirma la edición de tu libro</Text>
          {saveError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{saveError}</Text>}
          {lookup.data.map((book) => (
            <IsbnBookCard key={book.external_id ?? book.isbn} book={book} saving={saving} onSave={onSave} />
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
  pages: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
});
