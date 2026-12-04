import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import { noteImageSource, useBookNotes } from '@/api/notes';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';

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

export function BookNotes({ userId, userBookId }: { userId: number; userBookId: number }) {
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
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Mis notas</Text>
      <LibraryAction
        label="Agregar nota"
        onPress={() => router.push({ pathname: '/biblioteca/[userBookId]/notas/agregar', params: { userBookId } })}
      />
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
      {data?.length === 0 && !error && <Text style={{ color: colors.textSecondary }}>Aún no tienes notas en este libro.</Text>}
      {data?.map((note) => (
        <View key={note.id} style={[styles.note, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {note.page_number !== null && <Text style={[styles.page, { color: colors.accent }]}>Página {note.page_number}</Text>}
          {!!note.quote_text && <Text selectable style={[styles.quote, { color: colors.textSecondary }]}>{note.quote_text}</Text>}
          {note.comment !== null && <Text selectable style={[styles.comment, { color: colors.text }]}>{note.comment}</Text>}
          {note.has_image && (token ? <NotePhoto noteId={note.id} token={token} /> : (
            <Text style={{ color: colors.textSecondary }}>
              {token === undefined ? 'Cargando imagen…' : 'No se pudo cargar la imagen.'}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { fontSize: 18, fontWeight: '700' },
  note: { gap: 9, padding: 12, borderRadius: 14, borderWidth: 1 },
  page: { fontSize: 13, fontWeight: '700' },
  comment: { fontSize: 15, lineHeight: 23 },
  quote: { fontSize: 14, lineHeight: 21, fontStyle: 'italic' },
  image: { width: '100%', height: 240, borderRadius: 10 },
});
