import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import type { NotesExport } from '@/api/notes';

export async function saveNotesExport(exported: NotesExport): Promise<void> {
  const bytes = new Uint8Array(exported.bytes);
  if (Platform.OS === 'android') {
    let destination: Directory;
    try {
      destination = await Directory.pickDirectoryAsync();
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ERR_PICKER_CANCELLED') return;
      throw error;
    }

    const file = destination.createFile(exported.filename, exported.mimeType);
    try {
      await file.write(bytes);
    } catch (error) {
      file.delete();
      throw error;
    }
    return;
  }

  if (!await isAvailableAsync()) {
    throw new Error('Este dispositivo no permite abrir el menú para guardar archivos.');
  }

  const cache = new Directory(Paths.cache, 'apuntes');
  cache.create({ idempotent: true });
  const file = new File(cache, exported.filename);
  try {
    await file.write(bytes);
    await shareAsync(file.uri);
  } finally {
    // La copia elegida por el usuario queda fuera de la caché privada de la app.
    if (file.exists) file.delete();
  }
}
