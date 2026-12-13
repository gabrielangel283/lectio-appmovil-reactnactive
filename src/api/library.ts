import type { BookInput, ExternalBook } from './books';
import { apiClient } from './client';
import type { UserBook } from './user';

export type NewLibraryBook =
  | { source: 'manual'; book: BookInput }
  | { source: 'catalog'; book: ExternalBook; pagesEnteredManually?: boolean };

export async function addLibraryBook(input: NewLibraryBook, token: string): Promise<UserBook> {
  const config = { headers: { Authorization: `Bearer ${token}` } };
  const { data } = input.source === 'manual'
    ? await apiClient.post<UserBook>('/library/custom', input.book, config)
    : await apiClient.post<UserBook>('/library/', {
      book: input.book,
      ...(input.pagesEnteredManually ? { pages_entered_manually: true } : {}),
    }, config);
  return data;
}

export async function removeLibraryBook(userBookId: number, token: string): Promise<void> {
  await apiClient.delete(`/library/${userBookId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type ReadingUpdate =
  | { status: 'finished' }
  | { rating: number | null }
  | { total_pages: number }
  | { review: string | null };

export async function updateReading(userBookId: number, update: ReadingUpdate, token: string): Promise<UserBook> {
  const { data } = await apiClient.patch<UserBook>(`/library/${userBookId}`, update, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}
