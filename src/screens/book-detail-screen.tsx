import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBooksForUser } from '@/api';
import { useAuth } from '@/auth/provider';
import { BookCover } from '@/components/book-cover';
import { BookNotes } from '@/components/book-notes';
import { BookProgress } from '@/components/book-progress';
import { BookRating } from '@/components/book-rating';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import { formatLabels, formatReadingDate, parseUserBookId, statusLabels } from '@/utils/library';

function DetailField({ label, value }: { label: string; value: string }) {
  const colors = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

export default function BookDetailScreen() {
  const { user } = useAuth();
  const { userBookId } = useLocalSearchParams<{ userBookId?: string | string[] }>();
  const id = parseUserBookId(userBookId);
  const { data: books, error, isRefetching, refetch } = useBooksForUser(user?.id);
  const entry = id === null ? undefined : books?.find((item) => item.id === id);
  const colors = useTheme();
  const panelColors = { backgroundColor: colors.backgroundElement, borderColor: colors.border };
  const retry = () => { void refetch(); };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver a Biblioteca"
          onPress={() => router.dismissTo('/biblioteca')}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={20} tintColor={colors.accent} />
          <Text style={[styles.backLabel, { color: colors.accent }]}>Biblioteca</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Detalle del libro</Text>
        {!entry ? (
          error ? <LibraryError error={error} onRetry={retry} retrying={isRefetching} />
            : !books ? <LibraryFeedback title="Cargando el libro…" loading />
              : <LibraryFeedback title="Libro no encontrado en tu biblioteca" description="Regresa a Biblioteca para consultar tus libros disponibles." />
        ) : (
          <>
            {error && <LibraryError error={error} onRetry={retry} retrying={isRefetching} />}
            <View style={styles.hero}>
              <BookCover key={entry.id} url={entry.book.cover_url} large />
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{entry.book.title}</Text>
              <Text style={[styles.authors, { color: colors.textSecondary }]}>{entry.book.authors}</Text>
              <View style={[styles.badge, { backgroundColor: colors.backgroundSelected }]}>
                <Text style={[styles.badgeLabel, { color: colors.accent }]}>{statusLabels[entry.status]}</Text>
              </View>
            </View>
            <View style={[styles.panel, panelColors]}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Tu lectura</Text>
              <BookProgress entry={entry} />
              {user && <BookRating key={entry.id} userId={user.id} entry={entry} />}
              <DetailField label="Inicio de lectura" value={formatReadingDate(entry.started_at)} />
              <DetailField label="Fin de lectura" value={formatReadingDate(entry.finished_at)} />
            </View>
            <View style={[styles.panel, panelColors]}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Datos del libro</Text>
              <DetailField label="Formato" value={formatLabels[entry.book.format]} />
              <DetailField label="Páginas" value={String(entry.book.total_pages)} />
              <DetailField label="ISBN" value={entry.book.isbn ?? 'Sin registrar'} />
            </View>
            <View style={[styles.panel, panelColors]}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Tu reseña</Text>
              <Text selectable style={[styles.review, { color: entry.review?.trim() ? colors.text : colors.textSecondary }]}>
                {entry.review?.trim() || 'Aún no has registrado una reseña.'}
              </Text>
            </View>
            {user && (
              <View style={[styles.panel, panelColors]}>
                <BookNotes key={entry.id} userId={user.id} userBookId={entry.id} />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, gap: 20 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 8, paddingRight: 16 },
  backLabel: { fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 26, fontWeight: '800' },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  authors: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  badge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  badgeLabel: { fontSize: 13, fontWeight: '700' },
  panel: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 18 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  field: { gap: 5 },
  label: { fontSize: 13 },
  value: { fontSize: 15, lineHeight: 22 },
  review: { fontSize: 15, lineHeight: 24 },
  pressed: { opacity: 0.7 },
});
