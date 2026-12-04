import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import type { BookInput } from '@/api/books';
import { AddBookButton } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';
import { libraryBookResolver } from '@/resolvers/library-book';
import type { LibraryBookFields } from '@/schemas/library-book';
import { formatLabels } from '@/utils/library';

type FieldIcon = SymbolViewProps['name'];

const textFields: {
  name: Exclude<keyof LibraryBookFields, 'format'>;
  label: string;
  icon: FieldIcon;
  inputMode?: TextInputProps['inputMode'];
}[] = [
  { name: 'title', label: 'Título', icon: { ios: 'book.closed', android: 'menu_book', web: 'menu_book' } },
  { name: 'authors', label: 'Autor o autores', icon: { ios: 'person', android: 'person', web: 'person' } },
  { name: 'total_pages', label: 'Número de páginas', icon: { ios: 'doc.text', android: 'description', web: 'description' }, inputMode: 'numeric' },
  { name: 'isbn', label: 'ISBN (opcional)', icon: { ios: 'barcode', android: 'barcode', web: 'barcode' } },
  { name: 'cover_url', label: 'URL de portada (opcional)', icon: { ios: 'photo', android: 'image', web: 'image' }, inputMode: 'url' },
];

const formats = ['physical', 'ebook', 'audiobook'] as const;
const formatIcon: FieldIcon = { ios: 'square.stack', android: 'layers', web: 'layers' };

function FieldLabel({ label, icon }: { label: string; icon: FieldIcon }) {
  const colors = useTheme();
  return (
    <View style={styles.labelRow}>
      <SymbolView name={icon} size={18} tintColor={colors.accent} aria-hidden />
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

export function ManualBookForm({ isbn, onSave, saving, error }: {
  isbn: string;
  onSave: (book: BookInput) => Promise<void>;
  saving: boolean;
  error: string | null;
}) {
  const colors = useTheme();
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<LibraryBookFields, unknown, BookInput>({
    defaultValues: { title: '', authors: '', total_pages: '', format: 'physical', isbn, cover_url: '' },
    resolver: libraryBookResolver,
  });
  const submit = handleSubmit(onSave);
  const busy = saving || isSubmitting;

  return (
    <View style={styles.form}>
      {textFields.map(({ name, label, icon, inputMode }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <FieldLabel label={label} icon={icon} />
              <TextInput
                ref={field.ref}
                accessibilityLabel={label}
                aria-invalid={!!fieldState.error}
                editable={!busy}
                inputMode={inputMode}
                autoCapitalize={name === 'isbn' || name === 'cover_url' ? 'none' : 'sentences'}
                autoCorrect={name === 'title' || name === 'authors'}
                value={field.value}
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                style={[styles.input, {
                  color: colors.text, backgroundColor: colors.field,
                  borderColor: fieldState.error ? colors.error : colors.fieldBorder,
                }]}
              />
              {fieldState.error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{fieldState.error.message}</Text>}
            </View>
          )}
        />
      ))}
      <Controller
        control={control}
        name="format"
        render={({ field, fieldState }) => (
          <View style={styles.field}>
            <FieldLabel label="Formato" icon={formatIcon} />
            <View accessibilityRole="radiogroup" accessibilityLabel="Formato" style={styles.formats}>
              {formats.map((format) => {
                const checked = format === field.value;
                return (
                  <Pressable
                    key={format}
                    accessibilityRole="radio"
                    accessibilityState={{ checked }}
                    aria-checked={checked}
                    disabled={busy}
                    onPress={() => field.onChange(format)}
                    style={[styles.format, {
                      backgroundColor: checked ? colors.backgroundSelected : colors.backgroundElement,
                      borderColor: checked ? colors.accent : colors.border,
                    }]}>
                    <Text style={{ color: checked ? colors.accent : colors.text }}>{formatLabels[format]}</Text>
                  </Pressable>
                );
              })}
            </View>
            {fieldState.error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{fieldState.error.message}</Text>}
          </View>
        )}
      />
      {error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
      <AddBookButton
        label={busy ? 'Guardando…' : 'Guardar en mi biblioteca'}
        icon={{ ios: 'checkmark', android: 'check', web: 'check' }}
        disabled={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18 },
  field: { gap: 7 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  formats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  format: { minHeight: 44, borderWidth: 1, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9 },
});
