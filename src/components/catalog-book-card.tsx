import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { ExternalBook, IsbnLookupBook } from '@/api/books';
import { AddBookButton } from '@/components/add-book-button';
import { BookCover } from '@/components/book-cover';
import { useTheme } from '@/hooks/use-theme';
import { bookPageCountSchema } from '@/schemas/library-book';

export function CatalogBookCard({ book, saving, onSave, showIsbn = false, saveError }: {
  book: IsbnLookupBook;
  saving: boolean;
  onSave: (book: ExternalBook, pagesEnteredManually: boolean) => void;
  showIsbn?: boolean;
  saveError?: string | null;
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
          {showIsbn && book.isbn && <Text style={{ color: colors.textSecondary }}>ISBN {book.isbn}</Text>}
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
      {saveError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{saveError}</Text>}
      <AddBookButton
        label={saving ? 'Guardando…' : 'Confirmar y guardar'}
        disabled={saving || totalPages === undefined}
        onPress={() => {
          if (totalPages !== undefined) onSave({ ...book, total_pages: totalPages }, book.total_pages === null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 14 },
  book: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metadata: { flex: 1, gap: 6 },
  title: { fontSize: 17, fontWeight: '700' },
  pages: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
});
