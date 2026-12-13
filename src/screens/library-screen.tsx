import { router, useRoute } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBooksForUser, type UserBook } from '@/api';
import { useAuth } from '@/auth/provider';
import { BookCover } from '@/components/book-cover';
import { BookProgress } from '@/components/book-progress';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { RemoveLibraryBookModal } from '@/components/remove-library-book-modal';
import { SectionWordmark } from '@/components/section-wordmark';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import {
  filterLibrary, libraryFilters, libraryHref, libraryRatingFilters, parseLibraryFilters, statusLabels,
  type LibraryFilter, type LibraryRatingFilter, type LibraryRouteParams,
} from '@/utils/library';

const statusIcons = {
  all: { ios: 'books.vertical', android: 'auto_stories', web: 'auto_stories' },
  want_to_read: { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' },
  reading: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  finished: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  abandoned: { ios: 'archivebox', android: 'inventory_2', web: 'inventory_2' },
} as const;

const starOutline = { ios: 'star', android: 'star_border', web: 'star_border' } as const;
const ratingHighlight = {
  light: { background: '#FFF5D7', border: '#BC800D', star: '#B57800', text: '#765000' },
  dark: { background: '#3C301A', border: '#BA8D34', star: '#FFCA4D', text: '#FFE2A0' },
} as const;

function LibraryBookCard({ entry, onRemove }: { entry: UserBook; onRemove: () => void }) {
  const colors = useTheme();
  const ratingLabel = entry.rating === null ? '' : `, puntuación ${entry.rating} de 5`;
  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.book.title}, ${entry.book.authors}, ${statusLabels[entry.status]}${ratingLabel}`}
        accessibilityHint="Abre el detalle del libro"
        onPress={() => router.push({ pathname: '/biblioteca/[userBookId]', params: { userBookId: entry.id } })}
        style={({ pressed }) => [styles.bookLink, pressed && styles.pressed]}>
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
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${entry.book.title} de la biblioteca`}
        accessibilityHint="Abre una confirmación" onPress={onRemove} style={styles.removeTarget}>
        {({ pressed }) => (
          <View style={[styles.removeIcon, { backgroundColor: colors.field, borderColor: colors.border }]}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={15} tintColor={pressed ? colors.error : colors.textSecondary} aria-hidden />
          </View>
        )}
      </Pressable>
    </View>
  );
}

function StatusFilters({ value, onChange }: {
  value: LibraryFilter;
  onChange: (value: LibraryFilter) => void;
}) {
  const colors = useTheme();

  return (
    <View style={styles.filterGroup} accessibilityRole="radiogroup" accessibilityLabel="Estado de lectura">
      <Text style={[styles.filterHeading, { color: colors.text }]}>Estado de lectura</Text>
      <View style={styles.statusFilters}>
        {libraryFilters.map((option) => {
          const selected = option.value === value;
          const color = selected ? colors.accent : colors.textSecondary;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.filterButton, styles.statusFilter, {
                backgroundColor: selected ? colors.backgroundSelected : colors.backgroundElement,
                borderColor: selected ? colors.accent : colors.border,
              }, pressed && styles.pressed]}>
              <SymbolView name={statusIcons[option.value]} size={16} tintColor={color} />
              <Text style={[styles.filterLabel, { color }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function RatingFilters({ value, onChange }: {
  value: LibraryRatingFilter;
  onChange: (value: LibraryRatingFilter) => void;
}) {
  const colors = useTheme();
  const highlight = ratingHighlight[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const allSelected = value === 'all';

  return (
    <View style={styles.filterGroup} accessibilityRole="radiogroup" accessibilityLabel="Puntuación">
      <View style={styles.ratingHeadingRow}>
        <Text style={[styles.filterHeading, { color: colors.text }]}>Puntuación</Text>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: allSelected }}
          aria-checked={allSelected}
          onPress={() => onChange('all')}
          style={({ pressed }) => [styles.filterButton, styles.allRatings, {
            backgroundColor: allSelected ? colors.backgroundSelected : colors.backgroundElement,
            borderColor: allSelected ? colors.accent : colors.border,
          }, pressed && styles.pressed]}>
          <Text style={[styles.filterLabel, { color: allSelected ? colors.accent : colors.textSecondary }]}>Todas</Text>
        </Pressable>
      </View>
      <View style={styles.ratingFilters}>
        {libraryRatingFilters.filter((option) => option.value !== 'all').map((option) => {
          const selected = option.value === value;
          const unrated = option.value === 'unrated';
          const selection = unrated
            ? { background: colors.backgroundSelected, border: colors.accent, star: colors.accent }
            : highlight;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.filterButton, styles.ratingFilter, {
                backgroundColor: selected ? selection.background : colors.backgroundElement,
                borderColor: selected ? selection.border : colors.border,
              }, pressed && styles.pressed]}>
              {selected ? (
                <SymbolView
                  name="star.fill"
                  size={18}
                  tintColor={selection.star}
                  fallback={<Text aria-hidden style={[styles.filledStar, { color: selection.star }]}>★</Text>}
                />
              ) : (
                <SymbolView name={starOutline} size={18} tintColor={unrated ? colors.accent : colors.textSecondary} />
              )}
              {!unrated && <Text style={[styles.filterLabel, { color: selected ? highlight.text : colors.textSecondary }]}>{option.value}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function LibraryScreen() {
  const { user } = useAuth();
  return <UserLibrary key={user?.id} userId={user?.id} />;
}

function UserLibrary({ userId }: { userId: number | undefined }) {
  const [removal, setRemoval] = useState<UserBook | null>(null);
  // El texto de búsqueda puede contener secuencias literales como %20.
  const { params } = useRoute<{ key: string; name: string; params?: LibraryRouteParams }>();
  const { status, rating, query } = parseLibraryFilters(params ?? {});
  const colors = useTheme();
  const { data: books, error, isPending, isRefetching, refetch } = useBooksForUser(userId);
  const filteredBooks = useMemo(() => filterLibrary(books ?? [], query, status, rating), [books, query, status, rating]);
  const hasFilters = query.length > 0 || status !== 'all' || rating !== 'all';
  const resetFilters = () => router.setParams(libraryHref().params);
  const retry = () => { void refetch(); };

  function confirmRemoval(entry: UserBook) {
    Keyboard.dismiss();
    setRemoval(entry);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredBooks}
        keyExtractor={(entry) => String(entry.id)}
        renderItem={({ item }) => <LibraryBookCard entry={item} onRemove={() => confirmRemoval(item)} />}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={isRefetching}
        onRefresh={retry}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.wordmarkRow}>
              <SectionWordmark />
            </View>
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
            <StatusFilters value={status} onChange={(estado) => router.setParams({ estado })} />
            <RatingFilters value={rating} onChange={(value) => router.setParams({ puntuacion: String(value) })} />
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
      {userId !== undefined && removal && (
        <RemoveLibraryBookModal entry={removal} userId={userId} onClose={() => setRemoval(null)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, paddingTop: 18, gap: 12 },
  header: { gap: 14 },
  wordmarkRow: { minHeight: 44, justifyContent: 'center' },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  heading: { fontSize: 30, fontWeight: '800', flexShrink: 1 },
  addButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: -8, marginBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 15, paddingVertical: 12, paddingRight: 10 },
  clearSearch: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  filterGroup: { gap: 6 },
  filterHeading: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  filterButton: { minHeight: 44, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  filterLabel: { flexShrink: 1, fontSize: 13, fontWeight: '700' },
  statusFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusFilter: { gap: 5, borderRadius: 22, paddingHorizontal: 10, maxWidth: '100%' },
  ratingHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  allRatings: { borderRadius: 22, paddingHorizontal: 12 },
  ratingFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  ratingFilter: { minWidth: 44, flexGrow: 1, gap: 2, paddingHorizontal: 5, borderRadius: 12 },
  filledStar: { width: 18, fontSize: 18, lineHeight: 18, textAlign: 'center' },
  results: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  resultCount: { fontSize: 13, flexShrink: 1 },
  reset: { minHeight: 44, justifyContent: 'center' },
  resetLabel: { fontSize: 13, fontWeight: '600' },
  card: { flexDirection: 'row', borderRadius: 18, borderWidth: 1 },
  bookLink: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingRight: 0 },
  removeTarget: { width: 48, height: 48, marginTop: 3, alignItems: 'center', justifyContent: 'center' },
  removeIcon: { width: 30, height: 30, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bookCopy: { flex: 1, minWidth: 0, gap: 5 },
  bookTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  author: { fontSize: 13, lineHeight: 18 },
  bookDetails: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2 },
  status: { fontSize: 12, fontWeight: '700', marginVertical: 2 },
  rating: { fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
