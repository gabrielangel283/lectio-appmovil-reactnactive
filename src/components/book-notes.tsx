import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { deleteBookNote, noteImageSource, notesKey, updateBookNote, useBookNotes, type BookNote, type NoteUpdate } from '@/api/notes';
import { getAccessToken } from '@/auth/token-store';
import { BookNoteAction } from '@/components/book-note-action';
import { BookNoteEditor } from '@/components/book-note-editor';
import { LibraryFeedback } from '@/components/library-feedback';
import { statisticsIcons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';

const icons = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  note: { ios: 'note.text', android: 'sticky_note_2', web: 'sticky_note_2' },
  quote: { ios: 'quote.opening', android: 'format_quote', web: 'format_quote' },
  photo: { ios: 'photo', android: 'photo', web: 'photo' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  remove: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
  cancel: { ios: 'xmark', android: 'close', web: 'close' },
} as const satisfies Record<string, SymbolViewProps['name']>;

function NotePhoto({ noteId, token }: { noteId: number; token: string }) {
  const colors = useTheme();
  const [failed, setFailed] = useState(false);
  return failed ? (
    <LibraryFeedback title="No se pudo cargar la imagen" actionLabel="Reintentar imagen" onAction={() => setFailed(false)} />
  ) : (
    <Image
      source={noteImageSource(noteId, token)}
      cachePolicy="none"
      contentFit="contain"
      accessibilityLabel="Imagen adjunta a la nota"
      onError={() => setFailed(true)}
      style={[styles.image, { backgroundColor: colors.background }]}
    />
  );
}

function BookNoteCard({ note, userId, totalPages, token }: {
  note: BookNote;
  userId: number;
  totalPages: number;
  token: string | null | undefined;
}) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const title = note.page_number === null ? 'Nota' : `Página ${note.page_number}`;
  const date = formatReadingDate(note.created_at.slice(0, 10));
  const quote = note.quote_text?.trim();
  const comment = note.comment?.trim();
  const text = (quote || comment || (note.has_image ? 'Foto adjunta' : 'Sin texto')).replace(/\s+/g, ' ');
  const preview = text.length > 80 ? `${text.slice(0, 80)}…` : text;
  const photoLabel = note.has_image && (quote || comment) ? ', con foto adjunta' : '';

  function changeMode(next: typeof mode) {
    Keyboard.dismiss();
    setError(null);
    setMode(next);
  }

  async function submit(changes: NoteUpdate | null) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const sessionToken = await getAccessToken();
      if (!sessionToken) throw new Error('Inicia sesión para modificar tus notas.');
      let updated: BookNote | null = null;
      if (changes) {
        updated = await updateBookNote(note.id, changes, sessionToken);
      } else {
        await deleteBookNote(note.id, sessionToken);
      }
      if (sessionToken !== await getAccessToken()) return;
      const key = notesKey(userId, note.user_book_id);
      await queryClient.cancelQueries({ queryKey: key });
      if (sessionToken !== await getAccessToken()) return;
      queryClient.setQueryData<BookNote[]>(key, (notes) => updated
        ? notes?.map((item) => item.id === updated.id ? updated : item)
        : notes?.filter((item) => item.id !== note.id));
      void queryClient.invalidateQueries({ queryKey: key });
      setMode('view');
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={[styles.note, { backgroundColor: colors.field, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${date}. ${preview}${photoLabel}`}
        accessibilityState={{ expanded, disabled: mode !== 'view' }} aria-expanded={expanded} disabled={mode !== 'view'}
        onPress={() => setExpanded((value) => !value)}
        style={({ pressed }) => [styles.noteHeader, pressed && { backgroundColor: colors.backgroundSelected }]}>
        <View style={[styles.noteIcon, { backgroundColor: colors.backgroundSelected }]}>
          <SymbolView name={icons.note} tintColor={colors.accent} size={17} aria-hidden />
        </View>
        <View style={styles.noteHeading}>
          <View style={styles.noteMeta}>
            <Text style={[styles.page, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.metadata, { color: colors.textSecondary }]}>{date}</Text>
          </View>
          {!expanded && <Text numberOfLines={1} style={[styles.preview, { color: colors.textSecondary }]}>{preview}</Text>}
        </View>
        {note.has_image && <SymbolView name={icons.photo} tintColor={colors.textSecondary} size={15} aria-hidden />}
        <SymbolView
          name={expanded ? statisticsIcons.up : statisticsIcons.down}
          tintColor={colors.textSecondary}
          size={16}
          aria-hidden
        />
      </Pressable>
      {expanded && (
        <View style={[styles.noteContent, { borderColor: colors.border }]}>
          {mode === 'edit' ? (
            <BookNoteEditor note={note} totalPages={totalPages} saving={busy}
              onSave={(changes) => void submit(changes)} onCancel={() => changeMode('view')} />
          ) : (
            <>
              {!!note.quote_text && (
                <View style={[styles.quoteBlock, { backgroundColor: colors.backgroundSelected, borderStartColor: colors.accent }]}>
                  <SymbolView name={icons.quote} tintColor={colors.accent} size={16} aria-hidden />
                  <Text selectable style={[styles.quote, { color: colors.text }]}>{note.quote_text}</Text>
                </View>
              )}
              {!!note.comment && <Text selectable style={[styles.comment, { color: colors.text }]}>{note.comment}</Text>}
            </>
          )}
          {note.has_image && (token ? <NotePhoto noteId={note.id} token={token} /> : (
            <Text style={{ color: colors.textSecondary }}>
              {token === undefined ? 'Cargando imagen…' : 'No se pudo cargar la imagen.'}
            </Text>
          ))}
          {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
          {mode === 'view' && (
            <View style={styles.actions}>
              <BookNoteAction label="Editar" icon={icons.edit} onPress={() => changeMode('edit')} />
              <BookNoteAction label="Eliminar" icon={icons.remove} tone="danger" onPress={() => changeMode('delete')} />
            </View>
          )}
          {mode === 'delete' && (
            <View style={[styles.confirmation, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <Text accessibilityRole="header" style={[styles.page, { color: colors.text }]}>¿Eliminar esta nota?</Text>
              <View style={styles.actions}>
                <BookNoteAction label="Cancelar" icon={icons.cancel} disabled={busy} onPress={() => changeMode('view')} />
                <BookNoteAction
                  label={busy ? 'Eliminando…' : 'Eliminar nota'}
                  icon={icons.remove}
                  tone="danger"
                  disabled={busy}
                  onPress={() => void submit(null)}
                />
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export function BookNotes({ userId, userBookId, totalPages }: { userId: number; userBookId: number; totalPages: number }) {
  const colors = useTheme();
  const { data, error, isPending, isFetching, refetch } = useBookNotes(userId, userBookId);
  const [token, setToken] = useState<string | null>();
  const hasPhotos = data?.some((note) => note.has_image) ?? false;

  useEffect(() => {
    if (!hasPhotos) return;
    let current = true;
    void getAccessToken().then(
      (value) => { if (current) setToken(value); },
      () => { if (current) setToken(null); },
    );
    return () => { current = false; };
  }, [hasPhotos, userId]);

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Mis notas</Text>
        <BookNoteAction
          label="Agregar nota"
          icon={icons.add}
          tone="primary"
          onPress={() => router.push({ pathname: '/biblioteca/[userBookId]/notas/agregar', params: { userBookId } })}
        />
      </View>
      {isPending && <LibraryFeedback title="Cargando notas…" loading />}
      {error && (
        <LibraryFeedback
          title="No se pudieron cargar las notas"
          description={getApiErrorMessage(error)}
          actionLabel="Reintentar"
          disabled={isFetching}
          onAction={() => void refetch()}
        />
      )}
      {data?.length === 0 && !error && (
        <View style={[styles.empty, { backgroundColor: colors.field, borderColor: colors.border }]}>
          <View style={[styles.noteIcon, { backgroundColor: colors.backgroundSelected }]}>
            <SymbolView name={icons.note} tintColor={colors.accent} size={17} aria-hidden />
          </View>
          <Text style={[styles.emptyLabel, { color: colors.textSecondary }]}>Aún no tienes notas en este libro.</Text>
        </View>
      )}
      {data?.map((note) => (
        <BookNoteCard key={note.id} note={note} userId={userId} totalPages={totalPages} token={token} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  heading: { flexShrink: 1, fontSize: 20, fontWeight: '800' },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderRadius: 14 },
  emptyLabel: { flex: 1, fontSize: 14, lineHeight: 20 },
  note: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  noteHeader: { minHeight: 52, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  noteHeading: { flex: 1, gap: 2 },
  noteMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 2 },
  noteContent: { gap: 10, padding: 12, borderTopWidth: 1 },
  page: { fontSize: 14, fontWeight: '700' },
  metadata: { fontSize: 12 },
  preview: { fontSize: 14, lineHeight: 20 },
  comment: { fontSize: 15, lineHeight: 23 },
  quoteBlock: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 9, borderStartWidth: 3 },
  quote: { flex: 1, fontSize: 15, lineHeight: 23, fontStyle: 'italic' },
  image: { width: '100%', height: 240, borderRadius: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 6 },
  confirmation: { gap: 4, paddingHorizontal: 10, paddingTop: 10, borderWidth: 1, borderRadius: 10 },
});
