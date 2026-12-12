import type { BookInput, ExternalBook } from './books';
import { apiClient } from './client';
import type { UserBook } from './user';

export type NewLibraryBook =
  | { source: 'manual'; book: BookInput }
  | { source: 'catalog'; book: ExternalBook };

export async function addLibraryBook(input: NewLibraryBook, token: string): Promise<UserBook> {
  const config = { headers: { Authorization: `Bearer ${token}` } };
  const { data } = input.source === 'manual'
    ? await apiClient.post<UserBook>('/library/custom', input.book, config)
    : await apiClient.post<UserBook>('/library/', { book: input.book }, config);
  return data;
}

export type ReadingUpdate = { status: 'finished' } | { rating: number | null };

export async function updateReading(userBookId: number, update: ReadingUpdate, token: string): Promise<UserBook> {
  const { data } = await apiClient.patch<UserBook>(`/library/${userBookId}`, update, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}
