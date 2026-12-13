import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { BookNote, NoteUpdate } from '@/api/notes';
import { BookNoteAction } from '@/components/book-note-action';
import { statisticsIcons } from '@/constants/statistics-icons';
import { useTheme } from '@/hooks/use-theme';
import { validateNotePage } from '@/utils/notes';

const textFields = [
  { key: 'quote_text', label: 'Cita' },
  { key: 'comment', label: 'Comentario' },
] as const;

export function BookNoteEditor({ note, totalPages, saving, onSave, onCancel }: {
  note: BookNote;
  totalPages: number;
  saving: boolean;
  onSave: (changes: NoteUpdate) => void;
  onCancel: () => void;
}) {
  const colors = useTheme();
  const [original] = useState(note);
  const [draft, setDraft] = useState({
    quote_text: original.quote_text ?? '',
    comment: original.comment ?? '',
    page: original.page_number?.toString() ?? '',
  });
  const [validation, setValidation] = useState<string | null>(null);
  const inputColors = { color: colors.text, backgroundColor: colors.field, borderColor: colors.fieldBorder };

  function changeField(field: keyof typeof draft, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setValidation(null);
  }

  function submit() {
    const pageResult = validateNotePage(draft.page, totalPages);
    if (pageResult !== true) {
      setValidation(pageResult);
      return;
    }
    const quote = draft.quote_text.trim() || null;
    const comment = draft.comment.trim() || null;
    const page = draft.page.trim() ? Number(draft.page) : null;
    if (!quote && !comment && !note.has_image) {
      setValidation('Conserva una cita o un comentario en la nota.');
      return;
    }
    const changes: NoteUpdate = {
      ...(quote !== original.quote_text ? { quote_text: quote } : {}),
      ...(comment !== original.comment ? { comment } : {}),
      ...(page !== original.page_number ? { page_number: page } : {}),
    };
    if (Object.keys(changes).length) onSave(changes);
    else onCancel();
  }

  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Página (opcional)</Text>
        <TextInput accessibilityLabel="Página de la nota" style={[styles.input, inputColors]} inputMode="numeric"
          value={draft.page} onChangeText={(value) => changeField('page', value)} editable={!saving} />
      </View>
      {textFields.map(({ key, label }) => (
        <View key={key} style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <TextInput accessibilityLabel={label} style={[styles.input, styles.multiline, inputColors]} multiline
            value={draft[key]} onChangeText={(value) => changeField(key, value)} editable={!saving} />
        </View>
      ))}
      {validation && <Text accessibilityRole="alert" style={{ color: colors.error }}>{validation}</Text>}
      <View style={styles.actions}>
        <BookNoteAction
          label="Cancelar"
          icon={{ ios: 'xmark', android: 'close', web: 'close' }}
          onPress={onCancel}
          disabled={saving}
        />
        <BookNoteAction
          label={saving ? 'Guardando…' : 'Guardar cambios'}
          icon={statisticsIcons.check}
          tone="primary"
          onPress={submit}
          disabled={saving}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  field: { gap: 5 },
  label: { fontSize: 14, fontWeight: '700' },
  input: { minHeight: 46, padding: 11, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  multiline: { minHeight: 94, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 6 },
});
