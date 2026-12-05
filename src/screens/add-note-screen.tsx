import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getApiErrorMessage, queryClient, useBooksForUser } from '@/api';
import { createBookNote, notesKey, type BookNote } from '@/api/notes';
import { useAuth } from '@/auth/provider';
import { getAccessToken } from '@/auth/token-store';
import { LibraryAction } from '@/components/add-book-button';
import { LibraryError, LibraryFeedback } from '@/components/library-feedback';
import { useTheme } from '@/hooks/use-theme';
import { parseUserBookId } from '@/utils/library';
import { isTextRecognitionAvailable, recognizeQuote, textRecognitionUnavailableMessage } from '../../modules/lectio-text-recognition';

async function prepareNotePhoto(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const photo = ImageManipulator.manipulate(asset.uri);
  try {
    if (Math.max(asset.width, asset.height) > 2048) {
      photo.resize(asset.width >= asset.height ? { width: 2048 } : { height: 2048 });
    }
    const rendered = await photo.renderAsync();
    try {
      return (await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
    } finally {
      rendered.release();
    }
  } finally {
    photo.release();
  }
}

function returnToBook(userBookId: number | null) {
  if (userBookId === null) {
    router.dismissTo('/biblioteca');
  } else {
    router.dismissTo({ pathname: '/biblioteca/[userBookId]', params: { userBookId, seccion: 'apuntes' } });
  }
}

export default function AddNoteScreen() {
  const colors = useTheme();
  const { user } = useAuth();
  const { userBookId } = useLocalSearchParams<{ userBookId?: string | string[] }>();
  const id = parseUserBookId(userBookId);
  const { data, error, isFetching, refetch } = useBooksForUser(id !== null ? user?.id : undefined);
  const entry = data?.find((book) => book.id === id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Agregar nota</Text>
          {entry && user ? (
            <NoteForm key={`${user.id}:${entry.id}`} userId={user.id} userBookId={entry.id} totalPages={entry.book.total_pages} title={entry.book.title} />
          ) : (
            <>
              {id === null || data ? (
                <LibraryFeedback title="Libro no encontrado en tu biblioteca" />
              ) : error ? (
                <LibraryError error={error} onRetry={() => void refetch()} retrying={isFetching} />
              ) : (
                <LibraryFeedback title="Cargando el libro…" loading />
              )}
              <LibraryAction label="Volver" onPress={() => returnToBook(id)} secondary />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function NoteForm({ userId, userBookId, totalPages, title }: {
  userId: number;
  userBookId: number;
  totalPages: number;
  title: string;
}) {
  const colors = useTheme();
  const [comment, setComment] = useState('');
  const [quote, setQuote] = useState('');
  const [quoteDraft, setQuoteDraft] = useState<string | null>(null);
  const [page, setPage] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [attachPhoto, setAttachPhoto] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'photo' | 'ocr' | 'save' | null>(null);
  const action = useRef(false);
  const focusRef = useRef(false);
  useFocusEffect(useCallback(() => {
    focusRef.current = true;
    return () => { focusRef.current = false; };
  }, []));

  const inputColors = { color: colors.text, borderColor: colors.fieldBorder, backgroundColor: colors.field };

  async function extractQuote(uri: string) {
    setBusy('ocr');
    try {
      const text = await recognizeQuote(uri);
      if (focusRef.current) setQuoteDraft(text);
    } catch (failure) {
      if (focusRef.current) setError(failure instanceof Error ? failure.message : 'No se pudo extraer el texto. Intenta otra vez.');
    }
  }

  async function retryExtraction() {
    if (action.current || !photo) return;
    action.current = true;
    setError(null);
    try {
      await extractQuote(photo.uri);
    } finally {
      action.current = false;
      setBusy(null);
    }
  }

  async function pickImage(source: 'gallery' | 'camera', extract = false) {
    if (action.current) return;
    action.current = true;
    setBusy('photo');
    setError(null);
    try {
      if (source === 'camera' && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Activa el permiso de cámara en los ajustes o elige una foto de la galería.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsMultipleSelection: false };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !focusRef.current) return;
      const asset = result.assets[0];
      setPhoto(asset);
      setAttachPhoto(!extract);
      // El OCR recibe la fotografía original; la reducción solo se realiza al adjuntarla.
      if (extract) await extractQuote(asset.uri);
    } catch {
      setError('No se pudo preparar la foto. Intenta elegir otra imagen.');
    } finally {
      action.current = false;
      setBusy(null);
    }
  }

  async function save() {
    if (action.current) return;
    const text = comment.trim();
    const quoteText = quote.trim();
    const pageText = page.trim();
    const pageNumber = pageText ? Number(pageText) : null;
    if (!text && !quoteText && !(photo && attachPhoto)) {
      setError('Escribe una cita, un comentario o adjunta una imagen.');
      return;
    }
    if (pageNumber !== null && (!/^\d+$/.test(pageText) || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > totalPages)) {
      setError(`Ingresa una página entre 1 y ${totalPages}.`);
      return;
    }

    action.current = true;
    setBusy('save');
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token) return;
      let imageUri: string | null = null;
      if (photo && attachPhoto) {
        try {
          imageUri = await prepareNotePhoto(photo);
        } catch {
          setError('No se pudo preparar la foto. Intenta otra vez o guarda la nota sin adjuntarla.');
          return;
        }
      }
      if (token !== await getAccessToken()) return;
      const saved = await createBookNote({
        user_book_id: userBookId, comment: text || null, quote_text: quoteText || null, page_number: pageNumber,
      }, imageUri, token);
      if (token !== await getAccessToken()) return;
      const key = notesKey(userId, userBookId);
      await queryClient.cancelQueries({ queryKey: key });
      if (token !== await getAccessToken()) return;
      queryClient.setQueryData<BookNote[]>(key, (notes) => notes && [saved, ...notes.filter((note) => note.id !== saved.id)]);
      void queryClient.invalidateQueries({ queryKey: key });
      if (focusRef.current) returnToBook(userBookId);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 413
        ? 'La imagen debe pesar como máximo 5 MB. Elige otra foto.'
        : getApiErrorMessage(failure));
    } finally {
      action.current = false;
      setBusy(null);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Cita (opcional)</Text>
        <TextInput
          accessibilityLabel="Cita"
          placeholder="Escribe, pega o captura una frase del libro"
          placeholderTextColor={colors.textSecondary}
          multiline
          editable={!busy}
          value={quote}
          onChangeText={setQuote}
          style={[styles.input, styles.comment, inputColors]}
        />
        {isTextRecognitionAvailable ? (
          <>
            <LibraryAction label="Capturar cita" onPress={() => void pickImage('camera', true)} disabled={!!busy} secondary />
            <LibraryAction label="Leer cita desde galería" onPress={() => void pickImage('gallery', true)} disabled={!!busy} secondary />
          </>
        ) : <Text style={{ color: colors.textSecondary }}>{textRecognitionUnavailableMessage}</Text>}
        {busy === 'ocr' && <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>Extrayendo texto…</Text>}
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Comentario (opcional)</Text>
        <TextInput
          accessibilityLabel="Comentario"
          placeholder="Escribe tu nota"
          placeholderTextColor={colors.textSecondary}
          multiline
          editable={!busy}
          value={comment}
          onChangeText={setComment}
          style={[styles.input, styles.comment, inputColors]}
        />
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Página (opcional)</Text>
        <TextInput
          accessibilityLabel="Página (opcional)"
          inputMode="numeric"
          editable={!busy}
          value={page}
          onChangeText={setPage}
          style={[styles.input, inputColors]}
        />
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Imagen (opcional)</Text>
        {photo && (
          <>
            <Image source={photo.uri} cachePolicy="none" contentFit="contain" accessibilityLabel="Vista previa de la foto" style={styles.preview} />
            <View style={styles.photoOption}>
              <Text style={[styles.photoLabel, { color: colors.text }]}>Guardar foto con la nota</Text>
              <Switch accessibilityLabel="Guardar foto con la nota" value={attachPhoto} onValueChange={setAttachPhoto} disabled={!!busy} trackColor={{ true: colors.accent }} />
            </View>
            {isTextRecognitionAvailable && <LibraryAction label="Extraer texto de esta foto" onPress={() => void retryExtraction()} disabled={!!busy} secondary />}
          </>
        )}
        <LibraryAction label={photo ? 'Cambiar foto de galería' : 'Elegir de la galería'} onPress={() => void pickImage('gallery')} disabled={!!busy} secondary />
        <LibraryAction label="Tomar foto" onPress={() => void pickImage('camera')} disabled={!!busy} secondary />
        {photo && <LibraryAction label="Quitar foto" onPress={() => { setPhoto(null); setError(null); }} disabled={!!busy} secondary />}
        {busy === 'photo' && <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>Preparando foto…</Text>}
      </View>
      {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
      <LibraryAction label={busy === 'save' ? 'Guardando…' : 'Guardar nota'} onPress={() => void save()} disabled={!!busy} />
      <LibraryAction label="Volver al libro" onPress={() => returnToBook(userBookId)} disabled={!!busy} secondary />
      <Modal visible={quoteDraft !== null} animationType="slide" onRequestClose={() => setQuoteDraft(null)}>
        <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
          <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Revisar cita</Text>
              <Text style={{ color: colors.textSecondary }}>Corrige el texto y borra lo que no quieras conservar. Al usarlo se reemplazará el campo Cita.</Text>
              <TextInput
                accessibilityLabel="Texto reconocido"
                multiline
                value={quoteDraft ?? ''}
                onChangeText={setQuoteDraft}
                style={[styles.input, styles.review, inputColors]}
              />
              <LibraryAction label="Usar cita" disabled={!quoteDraft?.trim()} onPress={() => {
                setQuote(quoteDraft?.trim() ?? '');
                setQuoteDraft(null);
                setError(null);
              }} />
              <LibraryAction label="Cancelar revisión" onPress={() => setQuoteDraft(null)} secondary />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 24, gap: 16 },
  heading: { fontSize: 28, fontWeight: '800' },
  title: { fontSize: 16, fontWeight: '600' },
  form: { gap: 16 },
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600' },
  input: { minHeight: 46, padding: 12, fontSize: 16, borderWidth: 1, borderRadius: 12 },
  comment: { minHeight: 100, textAlignVertical: 'top' },
  review: { minHeight: 240, textAlignVertical: 'top' },
  photoOption: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photoLabel: { flex: 1, fontSize: 15 },
  preview: { width: '100%', height: 220, borderRadius: 12 },
});
