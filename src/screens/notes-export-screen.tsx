import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage, useBooksForUser } from '@/api';
import { exportBookNotes, useBookNotes, type BookNote, type NotesExportFormat } from '@/api/notes';
import { useAuth } from '@/auth/provider';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { BookCover } from '@/components/book-cover';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { useTheme } from '@/hooks/use-theme';
import { saveNotesExport } from '@/utils/save-notes-export';

const icons = {
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  quote: { ios: 'text.quote', android: 'format_quote', web: 'format_quote' },
  note: { ios: 'doc.text', android: 'description', web: 'description' },
  download: { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' },
  photo: { ios: 'photo', android: 'image', web: 'image' },
  select: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  selected: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  pdf: { ios: 'doc.richtext', android: 'picture_as_pdf', web: 'picture_as_pdf' },
  markdown: { ios: 'doc.plaintext', android: 'article', web: 'article' },
} as const;

const PREVIEW_LIMIT = 3;

function ExportIntro() {
  return (
    <View style={[styles.hero, lectiioStyles.blueGradient]}>
      <View style={styles.heroCopy}>
        <Text accessibilityRole="header" style={styles.heading}>Exportar apuntes</Text>
        <Text style={styles.heroDescription}>Guarda las citas y comentarios de un libro en PDF o Markdown.</Text>
      </View>
      <View style={styles.heroArt} aria-hidden importantForAccessibility="no-hide-descendants">
        <View style={styles.paperBehind} />
        <View style={styles.paper}>
          <SymbolView name={icons.note} size={37} tintColor={lectiioColors.deepBlue} aria-hidden />
        </View>
        <View style={styles.quoteBadge}>
          <SymbolView name={icons.quote} size={19} tintColor={lectiioColors.white} aria-hidden />
        </View>
        <View style={styles.downloadBadge}>
          <SymbolView name={icons.download} size={21} tintColor={lectiioColors.deepBlue} aria-hidden />
        </View>
      </View>
    </View>
  );
}

function NotePreviewCard({ note }: { note: BookNote }) {
  const colors = useTheme();

  return (
    <View style={[styles.noteCard, { backgroundColor: colors.field, borderColor: colors.border }]}>
      <View style={styles.noteMeta}>
        <View style={styles.noteLabel}>
          <SymbolView name={note.quote_text ? icons.quote : icons.note} size={16} tintColor={colors.accent} aria-hidden />
          <Text style={[styles.noteTag, { color: colors.accent }]}>
            {note.page_number === null ? 'Apunte' : `Página ${note.page_number}`}
          </Text>
        </View>
        {note.has_image && (
          <View style={styles.noteLabel}>
            <SymbolView name={icons.photo} size={16} tintColor={colors.textSecondary} aria-hidden />
            <Text style={[styles.noteTag, { color: colors.textSecondary }]}>Foto adjunta</Text>
          </View>
        )}
      </View>
      {!!note.quote_text && (
        <Text numberOfLines={3} style={[styles.noteCopy, styles.quote, { color: colors.text }]}>“{note.quote_text}”</Text>
      )}
      {!!note.comment && (
        <Text numberOfLines={3} style={[styles.noteCopy, { color: colors.textSecondary }]}>{note.comment}</Text>
      )}
    </View>
  );
}

function SelectedBookNotes({ userId, userBookId }: { userId: number; userBookId: number }) {
  const colors = useTheme();
  const notes = useBookNotes(userId, userBookId);

  return (
    <View style={styles.notes}>
      <Text accessibilityRole="header" style={[styles.subheading, { color: colors.text }]}>Apuntes recientes</Text>
      {notes.isPending ? <LibraryFeedback title="Cargando apuntes…" loading /> : notes.isError ? (
        <LibraryFeedback
          title="No se pudieron cargar los apuntes"
          description={getApiErrorMessage(notes.error)}
          actionLabel="Reintentar"
          disabled={notes.isFetching}
          onAction={() => void notes.refetch()}
        />
      ) : notes.data.length === 0 ? (
        <Text style={[styles.noteCopy, { color: colors.textSecondary }]}>Este libro aún no tiene apuntes.</Text>
      ) : (
        <>
          {notes.data.slice(0, PREVIEW_LIMIT).map((note) => <NotePreviewCard key={note.id} note={note} />)}
          {notes.data.length > PREVIEW_LIMIT && (
            <Text style={[styles.noteCopy, { color: colors.textSecondary }]}>
              La descarga incluye los {notes.data.length} apuntes del libro.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

export default function NotesExportScreen() {
  const { user } = useAuth();
  return user ? <NotesExport key={user.id} userId={user.id} /> : null;
}

function NotesExport({ userId }: { userId: number }) {
  const colors = useTheme();
  const books = useBooksForUser(userId);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [format, setFormat] = useState<NotesExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const selected = books.data?.find((entry) => entry.id === selectedId);
  const exporting = format !== null;

  useEffect(() => () => request.current?.abort(), []);

  function close() {
    if (request.current) return;
    if (router.canGoBack()) router.back();
    else router.replace('/perfil');
  }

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
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          onPress={close}
          disabled={exporting}
          style={({ pressed }) => [styles.back, (pressed || exporting) && styles.dimmed]}>
          <View style={[styles.backIcon, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <SymbolView name={icons.back} size={19} tintColor={colors.accent} aria-hidden />
          </View>
          <Text style={[styles.backLabel, { color: colors.text }]}>Volver</Text>
        </Pressable>
      </View>
      <FlatList
        data={books.data}
        extraData={selectedId}
        keyExtractor={(entry) => String(entry.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ExportIntro />
            {!!books.data?.length && (
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Elige un libro</Text>
            )}
          </View>
        }
        ListEmptyComponent={books.isPending ? <LibraryFeedback title="Cargando biblioteca…" loading /> : books.isError ? (
          <LibraryError error={books.error} onRetry={() => void books.refetch()} retrying={books.isFetching} />
        ) : <LibraryFeedback title="Aún no tienes libros en tu biblioteca." />}
        renderItem={({ item }) => {
          const isSelected = item.id === selectedId;
          return (
            <View style={[styles.bookCard, {
              borderColor: isSelected ? colors.accent : colors.border,
              backgroundColor: colors.backgroundElement,
            }]}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={`${item.book.title}, ${item.book.authors}`}
                accessibilityState={{ checked: isSelected, disabled: exporting }}
                disabled={exporting}
                onPress={() => { setSelectedId(item.id); setError(null); }}
                style={({ pressed }) => [styles.bookRow, (pressed || isSelected) && { backgroundColor: colors.backgroundSelected }]}>
                <BookCover url={item.book.cover_url} />
                <View style={styles.bookCopy}>
                  <Text style={[styles.bookTitle, { color: colors.text }]}>{item.book.title}</Text>
                  <Text style={[styles.noteCopy, { color: colors.textSecondary }]}>{item.book.authors}</Text>
                </View>
                <SymbolView
                  name={isSelected ? icons.selected : icons.select}
                  size={24}
                  tintColor={isSelected ? colors.accent : colors.fieldBorder}
                  aria-hidden
                />
              </Pressable>
              {isSelected && (
                <View style={styles.bookDetails}>
                  <View style={styles.actions}>
                    <Text accessibilityRole="header" style={[styles.subheading, { color: colors.text }]}>Formato de descarga</Text>
                    <View style={styles.formats}>
                      <View style={styles.formatButton}>
                        <LibraryAction label="Descargar PDF" icon={icons.pdf} disabled={exporting} onPress={() => void download('pdf')} />
                      </View>
                      <View style={styles.formatButton}>
                        <LibraryAction label="Descargar Markdown" icon={icons.markdown} disabled={exporting} onPress={() => void download('markdown')} secondary />
                      </View>
                    </View>
                    {!!format && (
                      <View style={styles.progress} accessibilityLiveRegion="polite" aria-live="polite">
                        <ActivityIndicator color={colors.accent} />
                        <Text style={{ color: colors.text }}>Preparando {format === 'pdf' ? 'PDF' : 'Markdown'}…</Text>
                      </View>
                    )}
                    {error && <Text accessibilityRole="alert" style={[styles.noteCopy, { color: colors.error }]}>{error}</Text>}
                    <Text style={[styles.noteCopy, { color: colors.textSecondary }]}>
                      Las fotos quedan en Lectiio. El archivo indica qué apuntes tienen adjuntos.
                    </Text>
                  </View>
                  <SelectedBookNotes userId={userId} userBookId={item.id} />
                </View>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12 },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 9, paddingRight: 10 },
  backIcon: { width: 40, height: 40, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  backLabel: { fontSize: 15, fontWeight: '700' },
  dimmed: { opacity: 0.65 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 12, gap: 12 },
  listHeader: { gap: 20 },
  hero: { minHeight: 160, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 18, borderRadius: 22 },
  heroCopy: { flexGrow: 1, flexBasis: 150, gap: 6 },
  heading: { fontSize: 28, fontWeight: '800', color: lectiioColors.white },
  heroDescription: { fontSize: 14, lineHeight: 21, color: lectiioColors.ice },
  heroArt: { width: 102, height: 105, alignSelf: 'center' },
  paperBehind: { position: 'absolute', top: 9, right: 15, width: 56, height: 78, borderRadius: 13, backgroundColor: '#80B6DD', transform: [{ rotate: '14deg' }] },
  paper: { position: 'absolute', top: 11, right: 24, width: 58, height: 77, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: lectiioColors.white, transform: [{ rotate: '-9deg' }] },
  quoteBadge: { position: 'absolute', top: 0, left: 0, width: 31, height: 31, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: lectiioColors.blue },
  downloadBadge: { position: 'absolute', right: 0, bottom: 2, width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: lectiioColors.ice },
  sectionTitle: { fontSize: 19, fontWeight: '800' },
  bookCard: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  bookCopy: { flex: 1, gap: 4, minWidth: 0 },
  bookTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  bookDetails: { padding: 14, gap: 18 },
  subheading: { fontSize: 15, fontWeight: '800' },
  actions: { gap: 8 },
  formats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formatButton: { flexGrow: 1, flexBasis: 148 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notes: { gap: 8 },
  noteCard: { gap: 6, padding: 11, borderWidth: 1, borderRadius: 13 },
  noteMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  noteLabel: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  noteTag: { flexShrink: 1, fontSize: 12, fontWeight: '700' },
  noteCopy: { fontSize: 14, lineHeight: 20 },
  quote: { fontStyle: 'italic' },
});
