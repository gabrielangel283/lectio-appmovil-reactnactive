import { useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { apiClient } from './client';

export interface BookNote {
  id: number;
  user_book_id: number;
  comment: string | null;
  page_number: number | null;
  quote_text: string | null;
  created_at: string;
  has_image: boolean;
}

interface NewNote {
  user_book_id: number;
  quote_text: string | null;
  comment: string | null;
  page_number: number | null;
}

export type NoteUpdate = Partial<Pick<BookNote, 'quote_text' | 'comment' | 'page_number'>>;

export const notesKey = (userId: number, userBookId: number) => ['users', userId, 'book-notes', userBookId] as const;

export type NotesExportFormat = 'markdown' | 'pdf';

export interface NotesExport {
  bytes: ArrayBuffer;
  filename: string;
  mimeType: string;
}

export async function exportBookNotes(
  userBookId: number, format: NotesExportFormat, signal: AbortSignal,
): Promise<NotesExport> {
  const mimeType = format === 'pdf' ? 'application/pdf' : 'text/markdown';
  const extension = format === 'pdf' ? 'pdf' : 'md';
  const { data, headers } = await apiClient.get<ArrayBuffer>('/notes/export', {
    params: { user_book_id: userBookId, format },
    headers: { Accept: mimeType },
    responseType: 'arraybuffer',
    signal,
  });
  const disposition: unknown = headers['content-disposition'];
  const filename = typeof disposition === 'string'
    ? /filename="([a-z0-9-]+\.(?:md|pdf))"/.exec(disposition)?.[1]
    : undefined;
  return { bytes: data, mimeType, filename: filename ?? "apuntes-" + userBookId + "." + extension };
}

export function useBookNotes(userId: number, userBookId: number) {
  return useQuery({
    queryKey: notesKey(userId, userBookId),
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<BookNote[]>('/notes/', { params: { user_book_id: userBookId }, signal });
      return data;
    },
  });
}

export function noteImageSource(noteId: number, token: string) {
  return {
    uri: apiClient.getUri({ url: `/notes/${noteId}/image` }),
    headers: { Authorization: `Bearer ${token}` },
  };
}

export async function updateBookNote(noteId: number, changes: NoteUpdate, token: string): Promise<BookNote> {
  const { data } = await apiClient.patch<BookNote>(`/notes/${noteId}`, changes, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function deleteBookNote(noteId: number, token: string): Promise<void> {
  await apiClient.delete(`/notes/${noteId}`, { headers: { Authorization: `Bearer ${token}` } });
}

export async function createBookNote(note: NewNote, imageUri: string | null, token: string): Promise<BookNote> {
  const headers = { Authorization: `Bearer ${token}` };
  if (!imageUri) {
    const { data } = await apiClient.post<BookNote>('/notes/', note, { headers });
    return data;
  }

  const form = new FormData();
  form.append('user_book_id', String(note.user_book_id));
  if (note.quote_text !== null) form.append('quote_text', note.quote_text);
  if (note.comment !== null) form.append('comment', note.comment);
  if (note.page_number !== null) form.append('page_number', String(note.page_number));
  if (Platform.OS === 'web') {
    const response = await fetch(imageUri);
    form.append('image', await response.blob(), 'nota.jpg');
  } else {
    // React Native FormData accepts a local URI in place of the browser's Blob.
    form.append('image', { uri: imageUri, name: 'nota.jpg', type: 'image/jpeg' } as unknown as Blob);
  }

  const { data } = await apiClient.post<BookNote>('/notes/with-image', form, {
    headers: { ...headers, 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
