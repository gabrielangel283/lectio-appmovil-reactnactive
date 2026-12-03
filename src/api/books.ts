import { useQuery } from '@tanstack/react-query';

import { apiClient } from './client';

export type BookFormat = 'physical' | 'ebook' | 'audiobook';

export interface ExternalBook {
  title: string;
  authors: string;
  total_pages: number;
  format: BookFormat;
  isbn: string | null;
  cover_url: string | null;
  external_id: string | null;
}

export async function searchBooks(query: string, signal?: AbortSignal): Promise<ExternalBook[]> {
  const term = query.trim();

  if (!term || term.length > 300) {
    throw new Error('Introduce un término de búsqueda de entre 1 y 300 caracteres.');
  }

  const { data } = await apiClient.get<ExternalBook[]>('/books/search', {
    params: { q: term },
    signal,
  });

  return data;
}

export function useSearchBooks(query: string) {
  const term = query.trim();

  return useQuery({
    queryKey: ['books', 'search', term],
    queryFn: ({ signal }) => searchBooks(term, signal),
    enabled: term.length > 0 && term.length <= 300,
  });
}


