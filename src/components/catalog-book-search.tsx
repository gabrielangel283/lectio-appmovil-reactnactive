import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { getApiErrorMessage, useSearchBooks, type ExternalBook } from '@/api';
import { AddBookButton } from '@/components/add-book-button';
import { CatalogBookCard } from '@/components/catalog-book-card';
import { LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';

const SEARCH_DELAY_MS = 350;

export function CatalogBookSearch({ scannedIsbn, saving, saveError, onSave, onManual }: {
  scannedIsbn: string;
  saving: boolean;
  saveError: string | null;
  onSave: (book: ExternalBook, pagesEnteredManually: boolean) => void;
  onManual: () => void;
}) {
  const colors = useTheme();
  const [query, setQuery] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const term = query.trim();
  const ready = term.length > 0 && term === debouncedTerm;
  const search = useSearchBooks(ready ? debouncedTerm : '');

  useEffect(() => {
    if (!term) return;
    const timeout = setTimeout(() => setDebouncedTerm(term), SEARCH_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [term]);

  function changeQuery(value: string) {
    setQuery(value);
    if (value.trim() !== term) {
      setDebouncedTerm('');
      setSelectedBookId(null);
    }
  }

  return (
    <View style={styles.search}>
      <View style={styles.field}>
        {scannedIsbn.length > 0 && <Text style={{ color: colors.textSecondary }}>ISBN escaneado {scannedIsbn}</Text>}
        <Text style={[styles.label, { color: colors.text }]}>Título o autor</Text>
        <TextInput
          accessibilityLabel="Título o autor"
          autoFocus
          editable={!saving}
          maxLength={300}
          placeholder="Ej. El siciliano o Mario Puzo"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="search"
          value={query}
          onChangeText={changeQuery}
          style={[styles.input, { color: colors.text, backgroundColor: colors.field, borderColor: colors.fieldBorder }]}
        />
      </View>

      {ready && (
        search.isPending ? (
          <LibraryFeedback title="Buscando libros…" loading />
        ) : search.isError ? (
          <LibraryFeedback
            title="No se pudo buscar en el catálogo"
            description={getApiErrorMessage(search.error)}
            actionLabel={search.isFetching ? 'Reintentando…' : 'Reintentar búsqueda'}
            onAction={() => void search.refetch()}
            disabled={search.isFetching}
          />
        ) : search.data.length === 0 ? (
          <LibraryFeedback title="No encontramos coincidencias" description="Prueba con otro título o autor." />
        ) : (
          search.data.map((book) => {
            const bookId = book.external_id ?? book.isbn;
            return (
              <CatalogBookCard
                key={bookId}
                book={book}
                saving={saving}
                showIsbn
                saveError={bookId === selectedBookId ? saveError : null}
                onSave={(confirmedBook, pagesEnteredManually) => {
                  setSelectedBookId(bookId);
                  onSave(confirmedBook, pagesEnteredManually);
                }}
              />
            );
          })
        )
      )}

      <AddBookButton label="Ingresar datos manualmente" onPress={onManual} disabled={saving} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { gap: 14 },
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
});
