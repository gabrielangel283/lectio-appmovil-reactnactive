import { router, useRoute } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBooksForUser, type UserBook } from '@/api';
import { useAuth } from '@/auth/provider';
import { BookCover } from '@/components/book-cover';
import { BookProgress } from '@/components/book-progress';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import {
  filterLibrary, libraryFilters, libraryHref, libraryRatingFilters, parseLibraryFilters, statusLabels, type LibraryRouteParams,
} from '@/utils/library';

function LibraryBookCard({ entry }: { entry: UserBook }) {
  const colors = useTheme();
  const ratingLabel = entry.rating === null ? '' : `, puntuación ${entry.rating} de 5`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.book.title}, ${entry.book.authors}, ${statusLabels[entry.status]}${ratingLabel}`}
      accessibilityHint="Abre el detalle del libro"
      onPress={() => router.push({ pathname: '/biblioteca/[userBookId]', params: { userBookId: entry.id } })}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }, pressed && styles.pressed]}>
      <BookCover url={entry.book.cover_url} />
      <View style={styles.bookCopy}>
        <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={2}>{entry.book.title}</Text>
        <Text style={[styles.author, { color: colors.textSecondary }]} numberOfLines={2}>{entry.book.authors}</Text>
        <View style={styles.bookDetails}>
          <Text style={[styles.status, { color: colors.accent }]}>{statusLabels[entry.status]}</Text>
          {entry.rating !== null && <Text style={[styles.rating, { color: colors.textSecondary }]}>★ {entry.rating}/5</Text>}
        </View>
        <BookProgress entry={entry} />
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={colors.textSecondary} />
    </Pressable>
  );
}

function LibraryFilterRow<Value extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const colors = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<Value, number>());

  useEffect(() => {
    const offset = offsets.current.get(value);
    if (offset !== undefined) scroll.current?.scrollTo({ x: offset, animated: false });
  }, [value]);

  return (
    <ScrollView ref={scroll} horizontal accessibilityRole="radiogroup" accessibilityLabel={label} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            onLayout={({ nativeEvent: { layout } }) => {
              offsets.current.set(option.value, layout.x);
              if (selected) scroll.current?.scrollTo({ x: layout.x, animated: false });
            }}
            style={({ pressed }) => [styles.filter, {
              backgroundColor: selected ? colors.button : colors.backgroundElement,
              borderColor: selected ? colors.button : colors.border,
            }, pressed && styles.pressed]}>
            <Text style={[styles.filterLabel, { color: selected ? '#FFFFFF' : colors.textSecondary }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function LibraryScreen() {
  const { user } = useAuth();
  // El texto de búsqueda puede contener secuencias literales como %20.
  const { params } = useRoute<{ key: string; name: string; params?: LibraryRouteParams }>();
  const { status, rating, query } = parseLibraryFilters(params ?? {});
  const colors = useTheme();
  const { data: books, error, isPending, isRefetching, refetch } = useBooksForUser(user?.id);
  const filteredBooks = useMemo(() => filterLibrary(books ?? [], query, status, rating), [books, query, status, rating]);
  const hasFilters = query.length > 0 || status !== 'all' || rating !== 'all';
  const resetFilters = () => router.setParams(libraryHref().params);
  const retry = () => { void refetch(); };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredBooks}
        keyExtractor={(entry) => String(entry.id)}
        renderItem={({ item }) => <LibraryBookCard entry={item} />}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={isRefetching}
        onRefresh={retry}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.brand, { color: colors.accent }]}>Lectiio</Text>
            <View style={styles.headingRow}>
              <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Biblioteca</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Agregar libro"
                onPress={() => router.push('/biblioteca/agregar')}
                style={({ pressed }) => [styles.addButton, { backgroundColor: colors.button }, pressed && styles.pressed]}>
                <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={24} tintColor="#FFFFFF" />
              </Pressable>
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Tus libros, cada historia a tu ritmo.</Text>
            <View style={[styles.search, { backgroundColor: colors.field, borderColor: colors.fieldBorder }]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={20} tintColor={colors.textSecondary} />
              <TextInput
                accessibilityLabel="Buscar en mi biblioteca por título, autor o ISBN"
                placeholder="Título, autor o ISBN"
                placeholderTextColor={colors.textSecondary}
                value={query}
                onChangeText={(q) => router.setParams({ q })}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                style={[styles.searchInput, { color: colors.text }]}
              />
              {query.length > 0 && (
                <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={() => router.setParams({ q: '' })} style={styles.clearSearch}>
                  <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={20} tintColor={colors.textSecondary} />
                </Pressable>
              )}
            </View>
            <LibraryFilterRow label="Estado de lectura" options={libraryFilters} value={status} onChange={(estado) => router.setParams({ estado })} />
            <View style={styles.ratingFilter}>
              <Text style={[styles.filterHeading, { color: colors.text }]}>Puntuación</Text>
              <LibraryFilterRow label="Puntuación" options={libraryRatingFilters} value={rating} onChange={(value) => router.setParams({ puntuacion: String(value) })} />
            </View>
            <View style={styles.results}>
              <Text accessibilityLiveRegion="polite" style={[styles.resultCount, { color: colors.textSecondary }]}>
                {books ? `${filteredBooks.length} ${filteredBooks.length === 1 ? 'libro' : 'libros'}` : 'Mis libros'}
              </Text>
              {hasFilters && (
                <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.reset}>
                  <Text style={[styles.resetLabel, { color: colors.accent }]}>Limpiar filtros</Text>
                </Pressable>
              )}
            </View>
            {books && error && <LibraryError error={error} onRetry={retry} retrying={isRefetching} />}
          </View>
        }
        ListEmptyComponent={
          !books && error ? <LibraryError error={error} onRetry={retry} retrying={isRefetching} />
            : isPending ? <LibraryFeedback title="Cargando tu biblioteca…" loading />
              : books?.length === 0 ? <LibraryFeedback title="Tu biblioteca está esperando historias" description="Aún no tienes libros en tu biblioteca." />
                : <LibraryFeedback title="No encontramos coincidencias" description="Prueba con otro término de búsqueda, estado o puntuación." actionLabel="Limpiar búsqueda y filtros" onAction={resetFilters} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, gap: 12 },
  header: { gap: 14 },
  brand: { fontSize: 17, fontWeight: '700' },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  heading: { fontSize: 30, fontWeight: '800', flexShrink: 1 },
  addButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: -8, marginBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 15, paddingVertical: 12, paddingRight: 10 },
  clearSearch: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  filters: { gap: 8 },
  ratingFilter: { gap: 8 },
  filterHeading: { fontSize: 14, fontWeight: '700' },
  filter: { minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10 },
  filterLabel: { fontSize: 13, fontWeight: '600' },
  results: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  resultCount: { fontSize: 13, flexShrink: 1 },
  reset: { minHeight: 44, justifyContent: 'center' },
  resetLabel: { fontSize: 13, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  bookCopy: { flex: 1, minWidth: 0, gap: 5 },
  bookTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  author: { fontSize: 13, lineHeight: 18 },
  bookDetails: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2 },
  status: { fontSize: 12, fontWeight: '700', marginVertical: 2 },
  rating: { fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
