import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { findBooksByIsbn, type ExternalBook } from '@/api/books';
import { AddBookButton } from '@/components/add-book-button';
import { CatalogBookCard } from '@/components/catalog-book-card';
import { LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';

export function IsbnBookResults({ isbn, userId, saving, saveError, onSave, onScan, onSearch, onManual }: {
  isbn: string;
  userId: number;
  saving: boolean;
  saveError: string | null;
  onSave: (book: ExternalBook, pagesEnteredManually: boolean) => void;
  onScan: () => void;
  onSearch: () => void;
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
  const showSearch = !lookup.isFetching && (lookup.isError || (lookup.isSuccess && lookup.data.length === 0));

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
            <CatalogBookCard key={book.external_id ?? book.isbn} book={book} saving={saving} onSave={onSave} />
          ))}
        </>
      ) : (
        <LibraryFeedback title="No encontramos una edición para este ISBN" />
      )}
      {showSearch && (
        <AddBookButton label="Buscar por título o autor" onPress={onSearch} disabled={saving} />
      )}
      <AddBookButton label="Ingresar datos manualmente" onPress={onManual} disabled={saving} secondary />
      <AddBookButton label="Escanear otro código" onPress={onScan} disabled={saving} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  results: { gap: 14 },
  isbn: { fontSize: 14, fontVariant: ['tabular-nums'] },
  title: { fontSize: 17, fontWeight: '700' },
});
