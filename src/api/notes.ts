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
  comment: string | null;
  page_number: number | null;
}

export const notesKey = (userId: number, userBookId: number) => ['users', userId, 'book-notes', userBookId] as const;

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

export async function createBookNote(note: NewNote, imageUri: string | null, token: string): Promise<BookNote> {
  const headers = { Authorization: `Bearer ${token}` };
  if (!imageUri) {
    const { data } = await apiClient.post<BookNote>('/notes/', note, { headers });
    return data;
  }

  const form = new FormData();
  form.append('user_book_id', String(note.user_book_id));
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
