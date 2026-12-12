import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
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

type NotePhoto = Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>;
type NoteFields = {
  quote: string;
  comment: string;
  page: string;
  photo: NotePhoto | null;
  attachPhoto: boolean;
};

const icons = {
  scan: { ios: 'text.viewfinder', android: 'document_scanner', web: 'document_scanner' },
  scanGallery: { ios: 'text.below.photo', android: 'image_search', web: 'image_search' },
  gallery: { ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' },
  camera: { ios: 'camera', android: 'camera_alt', web: 'camera_alt' },
  remove: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
  confirm: { ios: 'checkmark', android: 'check', web: 'check' },
  back: { ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' },
  cancel: { ios: 'xmark', android: 'close', web: 'close' },
} as const;

async function prepareNotePhoto(asset: NotePhoto): Promise<string> {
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

function NoteScrollView({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'android'} behavior="padding">
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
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
      <NoteScrollView>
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
            <LibraryAction label="Volver" icon={icons.back} onPress={() => returnToBook(id)} secondary />
          </>
        )}
      </NoteScrollView>
    </SafeAreaView>
  );
}

function NoteTextField({ control, name, label, accessibilityLabel, placeholder, disabled, multiline, validate, onEdit }: {
  control: Control<NoteFields>;
  name: 'quote' | 'comment' | 'page';
  label: string;
  accessibilityLabel: string;
  placeholder: string;
  disabled: boolean;
  multiline?: boolean;
  validate?: (value: string) => true | string;
  onEdit?: () => void;
}) {
  const colors = useTheme();
  return (
    <Controller
      control={control}
      name={name}
      rules={{ validate }}
      render={({ field, fieldState: { error } }) => (
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <TextInput
            ref={field.ref}
            accessibilityLabel={accessibilityLabel}
            aria-invalid={!!error}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            multiline={multiline}
            inputMode={name === 'page' ? 'numeric' : undefined}
            editable={!disabled}
            value={field.value}
            onBlur={field.onBlur}
            onChangeText={(value) => {
              field.onChange(value);
              onEdit?.();
            }}
            style={[styles.input, multiline && styles.comment, {
              color: colors.text,
              backgroundColor: colors.field,
              borderColor: error ? colors.error : colors.fieldBorder,
            }]}
          />
          {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error.message}</Text>}
        </View>
      )}
    />
  );
}

function NoteOption({ label, icon, disabled, onPress }: {
  label: string;
  icon: SymbolViewProps['name'];
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.option, {
        backgroundColor: pressed ? colors.backgroundSelected : colors.backgroundElement,
        borderColor: pressed ? colors.accent : colors.border,
        opacity: disabled ? 0.6 : 1,
      }]}>
      <View style={[styles.optionIcon, { backgroundColor: colors.backgroundSelected }]}>
        <SymbolView name={icon} size={20} tintColor={colors.accent} aria-hidden />
      </View>
      <Text style={[styles.optionLabel, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function NoteForm({ userId, userBookId, totalPages, title }: {
  userId: number;
  userBookId: number;
  totalPages: number;
  title: string;
}) {
  const colors = useTheme();
  const { control, clearErrors, handleSubmit, setError, setValue, formState: { errors, isSubmitting } } = useForm<NoteFields>({
    defaultValues: { quote: '', comment: '', page: '', photo: null, attachPhoto: true },
  });
  const photo = useWatch({ control, name: 'photo' });
  const [quoteDraft, setQuoteDraft] = useState<string | null>(null);
  const [mediaAction, setMediaAction] = useState<'photo' | 'ocr' | null>(null);
  const busy = mediaAction !== null || isSubmitting;
  const action = useRef(false);
  const focusRef = useRef(false);
  useFocusEffect(useCallback(() => {
    focusRef.current = true;
    return () => { focusRef.current = false; };
  }, []));

  const inputColors = { color: colors.text, borderColor: colors.fieldBorder, backgroundColor: colors.field };
  const clearContentError = () => {
    if (errors.root?.content) clearErrors('root.content');
  };

  function validatePage(value: string) {
    const page = value.trim();
    const number = Number(page);
    return !page || (/^\d+$/.test(page) && Number.isInteger(number) && number >= 1 && number <= totalPages)
      ? true
      : `Ingresa una página entre 1 y ${totalPages}.`;
  }

  async function extractQuote(uri: string) {
    Keyboard.dismiss();
    setMediaAction('ocr');
    try {
      const text = await recognizeQuote(uri);
      if (focusRef.current) setQuoteDraft(text);
    } catch (failure) {
      if (focusRef.current) setError('root.media', {
        message: failure instanceof Error ? failure.message : 'No se pudo extraer el texto. Intenta otra vez.',
      });
    }
  }

  function closeReview() {
    Keyboard.dismiss();
    setQuoteDraft(null);
  }

  async function retryExtraction() {
    if (action.current || !photo) return;
    action.current = true;
    clearErrors('root.media');
    try {
      await extractQuote(photo.uri);
    } finally {
      action.current = false;
      setMediaAction(null);
    }
  }

  async function pickImage(source: 'gallery' | 'camera', extract = false) {
    if (action.current) return;
    action.current = true;
    setMediaAction('photo');
    clearErrors('root.media');
    try {
      if (source === 'camera' && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('root.media', { message: 'Activa el permiso de cámara en los ajustes o elige una foto de la galería.' });
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsMultipleSelection: false };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !focusRef.current) return;
      const { uri, width, height } = result.assets[0];
      setValue('photo', { uri, width, height }, { shouldDirty: true });
      setValue('attachPhoto', !extract, { shouldDirty: true });
      clearErrors('root.save');
      if (!extract) clearContentError();
      // El OCR recibe la fotografía original; la reducción solo se realiza al adjuntarla.
      if (extract) await extractQuote(uri);
    } catch {
      setError('root.media', { message: 'No se pudo preparar la foto. Intenta elegir otra imagen.' });
    } finally {
      action.current = false;
      setMediaAction(null);
    }
  }

  async function save({ comment, quote, page, photo, attachPhoto }: NoteFields) {
    const text = comment.trim();
    const quoteText = quote.trim();
    const pageText = page.trim();
    const pageNumber = pageText ? Number(pageText) : null;
    if (!text && !quoteText && !(photo && attachPhoto)) {
      setError('root.content', { message: 'Escribe una cita, un comentario o adjunta una imagen.' });
      return;
    }

    try {
      const token = await getAccessToken();
      if (!token) return;
      let imageUri: string | null = null;
      if (photo && attachPhoto) {
        try {
          imageUri = await prepareNotePhoto(photo);
        } catch {
          setError('root.save', { message: 'No se pudo preparar la foto. Intenta otra vez o guarda la nota sin adjuntarla.' });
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
      setError('root.save', {
        message: failure instanceof ApiError && failure.status === 413
          ? 'La imagen debe pesar como máximo 5 MB. Elige otra foto.'
          : getApiErrorMessage(failure),
      });
    }
  }

  async function submit() {
    if (action.current) return;
    action.current = true;
    try {
      await handleSubmit(save)();
    } finally {
      action.current = false;
    }
  }

  return (
    <View style={styles.form}>
      <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>
      <View style={styles.field}>
        <NoteTextField
          control={control}
          name="quote"
          label="Cita (opcional)"
          accessibilityLabel="Cita"
          placeholder="Escribe, pega o captura una frase del libro"
          multiline
          disabled={busy}
          onEdit={clearContentError}
        />
        {isTextRecognitionAvailable ? (
          <View style={styles.optionRow}>
            <NoteOption label="Capturar cita" icon={icons.scan} onPress={() => void pickImage('camera', true)} disabled={busy} />
            <NoteOption label="Leer cita desde galería" icon={icons.scanGallery} onPress={() => void pickImage('gallery', true)} disabled={busy} />
          </View>
        ) : <Text style={[styles.hint, { color: colors.textSecondary }]}>{textRecognitionUnavailableMessage}</Text>}
        {mediaAction === 'ocr' && <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>Extrayendo texto…</Text>}
      </View>
      <NoteTextField
        control={control}
        name="comment"
        label="Comentario (opcional)"
        accessibilityLabel="Comentario"
        placeholder="Escribe tu nota"
        multiline
        disabled={busy}
        onEdit={clearContentError}
      />
      <NoteTextField
        control={control}
        name="page"
        label="Página (opcional)"
        accessibilityLabel="Página (opcional)"
        placeholder={`De 1 a ${totalPages}`}
        disabled={busy}
        validate={validatePage}
      />
      <View style={[styles.photoPanel, { backgroundColor: colors.field, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.text }]}>Imagen (opcional)</Text>
        {photo && (
          <>
            <Image source={photo.uri} cachePolicy="none" contentFit="contain" accessibilityLabel="Vista previa de la foto" style={[styles.preview, { backgroundColor: colors.background }]} />
            <View style={styles.photoOption}>
              <Text style={[styles.photoLabel, { color: colors.text }]}>Guardar foto con la nota</Text>
              <Controller
                control={control}
                name="attachPhoto"
                render={({ field }) => (
                  <Switch
                    accessibilityLabel="Guardar foto con la nota"
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      if (value) clearContentError();
                    }}
                    disabled={busy}
                    trackColor={{ true: colors.accent }}
                  />
                )}
              />
            </View>
            {isTextRecognitionAvailable && (
              <LibraryAction label="Extraer texto de esta foto" icon={icons.scan} onPress={() => void retryExtraction()} disabled={busy} secondary />
            )}
          </>
        )}
        <View style={styles.optionRow}>
          <NoteOption label={photo ? 'Cambiar foto de galería' : 'Elegir de la galería'} icon={icons.gallery} onPress={() => void pickImage('gallery')} disabled={busy} />
          <NoteOption label="Tomar foto" icon={icons.camera} onPress={() => void pickImage('camera')} disabled={busy} />
        </View>
        {photo && (
          <LibraryAction label="Quitar foto" icon={icons.remove} onPress={() => {
            setValue('photo', null, { shouldDirty: true });
            clearErrors('root');
          }} disabled={busy} secondary />
        )}
        {mediaAction === 'photo' && <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>Preparando foto…</Text>}
        {errors.root?.media && <Text accessibilityRole="alert" style={{ color: colors.error }}>{errors.root.media.message}</Text>}
      </View>
      <View style={styles.actions}>
        {errors.root?.content && <Text accessibilityRole="alert" style={{ color: colors.error }}>{errors.root.content.message}</Text>}
        {errors.root?.save && <Text accessibilityRole="alert" style={{ color: colors.error }}>{errors.root.save.message}</Text>}
        <LibraryAction label={isSubmitting ? 'Guardando…' : 'Guardar nota'} icon={icons.confirm} onPress={() => void submit()} disabled={busy} />
        <LibraryAction label="Volver al libro" icon={icons.back} onPress={() => returnToBook(userBookId)} disabled={busy} secondary />
      </View>
      <Modal visible={quoteDraft !== null} animationType="slide" onRequestClose={closeReview}>
        <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
          <NoteScrollView>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Revisar cita</Text>
            <Text style={{ color: colors.textSecondary }}>Corrige el texto y borra lo que no quieras conservar. Al usarlo se reemplazará el campo Cita.</Text>
            <TextInput
              accessibilityLabel="Texto reconocido"
              multiline
              value={quoteDraft ?? ''}
              onChangeText={setQuoteDraft}
              style={[styles.input, styles.review, inputColors]}
            />
            <LibraryAction label="Usar cita" icon={icons.confirm} disabled={!quoteDraft?.trim()} onPress={() => {
              if (!quoteDraft?.trim()) return;
              setValue('quote', quoteDraft, { shouldDirty: true });
              closeReview();
              clearContentError();
            }} />
            <LibraryAction label="Cancelar revisión" icon={icons.cancel} onPress={closeReview} secondary />
          </NoteScrollView>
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
  label: { fontSize: 15, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 19 },
  input: { minHeight: 46, padding: 12, fontSize: 16, borderWidth: 1, borderRadius: 12 },
  comment: { height: 104, textAlignVertical: 'top' },
  review: { height: 176, textAlignVertical: 'top' },
  photoPanel: { gap: 12, padding: 12, borderWidth: 1, borderRadius: 16 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexGrow: 1, flexBasis: 112, alignItems: 'flex-start', gap: 8, padding: 10, borderWidth: 1, borderRadius: 12 },
  optionIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  actions: { gap: 8 },
  photoOption: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photoLabel: { flex: 1, fontSize: 15 },
  preview: { width: '100%', height: 220, borderRadius: 12 },
});
