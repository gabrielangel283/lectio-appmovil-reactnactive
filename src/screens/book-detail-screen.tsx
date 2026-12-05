import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ComponentRef, type PropsWithChildren, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type UserBook, useBooksForUser } from '@/api';
import { useAuth } from '@/auth/provider';
import { BookCover } from '@/components/book-cover';
import { BookNotes } from '@/components/book-notes';
import { BookProgress } from '@/components/book-progress';
import { BookRating } from '@/components/book-rating';
import { BookReadingControls, BookReadingHistory } from '@/components/book-reading-sessions';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import { formatLabels, formatReadingDate, parseUserBookId, statusLabels } from '@/utils/library';

const detailTabs = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'historial', label: 'Historial' },
  { id: 'apuntes', label: 'Apuntes' },
] as const;

type BookDetailSection = (typeof detailTabs)[number]['id'];

function DetailField({ label, value }: { label: string; value: string }) {
  const colors = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function DetailPane({ visible, children }: PropsWithChildren<{ visible: boolean }>) {
  return (
    <View
      style={visible ? styles.pane : styles.hidden}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!visible}>
      {children}
    </View>
  );
}

function BookDetailSections({ userId, entry, section }: { userId: number; entry: UserBook; section: BookDetailSection }) {
  const colors = useTheme();
  const panelColors = { backgroundColor: colors.backgroundElement, borderColor: colors.border };
  const review = entry.review?.trim();

  return (
    <View>
      <DetailPane visible={section === 'resumen'}>
        <View style={[styles.panel, panelColors]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Tu lectura</Text>
          <BookProgress entry={entry} />
          <BookReadingControls userId={userId} entry={entry} />
          <BookRating userId={userId} entry={entry} />
          <DetailField label="Inicio de lectura" value={formatReadingDate(entry.started_at)} />
          <DetailField label="Fin de lectura" value={formatReadingDate(entry.finished_at)} />
        </View>
        <View style={[styles.panel, panelColors]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Datos del libro</Text>
          <DetailField label="Formato" value={formatLabels[entry.book.format]} />
          <DetailField label="Páginas" value={String(entry.book.total_pages)} />
          <DetailField label="ISBN" value={entry.book.isbn ?? 'Sin registrar'} />
        </View>
      </DetailPane>
      <DetailPane visible={section === 'historial'}>
        <View style={[styles.panel, panelColors]}>
          <BookReadingHistory userId={userId} userBookId={entry.id} />
        </View>
      </DetailPane>
      <DetailPane visible={section === 'apuntes'}>
        <View style={[styles.panel, panelColors]}>
          <BookNotes userId={userId} userBookId={entry.id} />
        </View>
        <View style={[styles.panel, panelColors]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Tu reseña</Text>
          <Text selectable style={[styles.review, { color: review ? colors.text : colors.textSecondary }]}>
            {review || 'Aún no has registrado una reseña.'}
          </Text>
        </View>
      </DetailPane>
    </View>
  );
}

export default function BookDetailScreen() {
  const { user } = useAuth();
  const { userBookId, seccion } = useLocalSearchParams<{ userBookId?: string | string[]; seccion?: string | string[] }>();
  const id = parseUserBookId(userBookId);
  const { data: books, error, isRefetching, refetch } = useBooksForUser(user?.id);
  const entry = id === null ? undefined : books?.find((item) => item.id === id);
  const section = detailTabs.find(({ id: tabId }) => tabId === seccion)?.id ?? 'resumen';
  const colors = useTheme();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const tabsY = useRef(0);
  const retry = () => { void refetch(); };

  function changeSection(next: BookDetailSection) {
    if (next === section) return;
    router.setParams({ seccion: next });
    if (scrollY.current > tabsY.current) {
      scrollView.current?.scrollTo({ y: tabsY.current, animated: false });
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollView}
        contentContainerStyle={styles.content}
        stickyHeaderIndices={entry && user ? [1] : undefined}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => { scrollY.current = nativeEvent.contentOffset.y; }}>
        <View
          style={styles.header}
          onLayout={({ nativeEvent: { layout } }) => { tabsY.current = layout.y + layout.height; }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => router.canGoBack() ? router.back() : router.replace('/biblioteca')}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={20} tintColor={colors.accent} />
            <Text style={[styles.backLabel, { color: colors.accent }]}>Volver</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Detalle del libro</Text>
          {error && <LibraryError error={error} onRetry={retry} retrying={isRefetching} />}
          {entry ? (
            <View style={styles.hero}>
              <BookCover key={entry.id} url={entry.book.cover_url} large />
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{entry.book.title}</Text>
              <Text style={[styles.authors, { color: colors.textSecondary }]}>{entry.book.authors}</Text>
              <View style={[styles.badge, { backgroundColor: colors.backgroundSelected }]}>
                <Text style={[styles.badgeLabel, { color: colors.accent }]}>{statusLabels[entry.status]}</Text>
              </View>
            </View>
          ) : !error && (!books ? <LibraryFeedback title="Cargando el libro…" loading />
            : <LibraryFeedback title="Libro no encontrado en tu biblioteca" description="Regresa a Biblioteca para consultar tus libros disponibles." />)}
        </View>
        {entry && user && (
          <View style={[styles.stickyTabs, { backgroundColor: colors.background }]}>
            <View accessibilityRole="tablist" accessibilityLabel="Secciones del libro"
              style={[styles.tabs, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              {detailTabs.map((tab) => {
                const selected = tab.id === section;
                return (
                  <Pressable
                    key={tab.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    onPress={() => changeSection(tab.id)}
                    style={({ pressed }) => [styles.tab, selected && { backgroundColor: colors.backgroundSelected }, pressed && styles.pressed]}>
                    <Text style={[styles.tabLabel, { color: selected ? colors.accent : colors.textSecondary }]}>{tab.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {entry && user && <BookDetailSections key={`${user.id}:${entry.id}`} userId={user.id} entry={entry} section={section} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24 },
  header: { gap: 20 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 8, paddingRight: 16 },
  backLabel: { fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 26, fontWeight: '800' },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  authors: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  badge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  badgeLabel: { fontSize: 13, fontWeight: '700' },
  stickyTabs: { paddingVertical: 10 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, borderWidth: 1 },
  tab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', padding: 4, borderRadius: 10 },
  tabLabel: { fontSize: 14, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  pane: { gap: 20 },
  hidden: { display: 'none' },
  panel: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 18 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  field: { gap: 5 },
  label: { fontSize: 13 },
  value: { fontSize: 15, lineHeight: 22 },
  review: { fontSize: 15, lineHeight: 24 },
  pressed: { opacity: 0.7 },
});
