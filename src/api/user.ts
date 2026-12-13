import { useQuery } from '@tanstack/react-query';

import type { ExternalBook } from './books';
import { apiClient } from './client';

export type UserBookStatus = 'want_to_read' | 'reading' | 'finished' | 'abandoned';

export interface LibraryBook extends ExternalBook {
  id: number;
  is_custom: boolean;
  created_at: string;
}

export interface UserBook {
  id: number;
  book: LibraryBook;
  can_edit_total_pages?: boolean;
  status: UserBookStatus;
  current_page: number;
  progress_percent: number;
  rating: number | null;
  review: string | null;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}

export const userBooksKey = (userId: number | null | undefined) => ['users', userId, 'books'] as const;

function isValidUserId(userId: number | null | undefined): userId is number {
  return typeof userId === 'number' && Number.isInteger(userId) && userId > 0 && userId <= 2147483647;
}

export async function getBooksForUser(
  userId: number, status?: UserBookStatus, signal?: AbortSignal,
): Promise<UserBook[]> {
  if (!isValidUserId(userId)) {
    throw new Error('Introduce un ID de usuario válido.');
  }

  const { data } = await apiClient.get<UserBook[]>(`/users/${userId}/books`, {
    params: status ? { status } : undefined,
    signal,
  });

  return data;
}

export function useBooksForUser(userId: number | null | undefined, status?: UserBookStatus) {
  return useQuery({
    queryKey: [...userBooksKey(userId), status ?? null],
    queryFn: ({ signal }) => getBooksForUser(userId ?? 0, status, signal),
    enabled: isValidUserId(userId),
  });
}
