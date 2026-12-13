import { queryOptions, useQuery } from '@tanstack/react-query';

import { apiClient } from './client';

export type BookFormat = 'physical' | 'ebook' | 'audiobook';

export interface BookInput {
  title: string;
  authors: string;
  total_pages: number;
  format: BookFormat;
  isbn: string | null;
  cover_url: string | null;
}

export interface ExternalBook extends BookInput {
  external_id: string | null;
}

export type IsbnLookupBook = Omit<ExternalBook, 'total_pages'> & { total_pages: number | null };

export async function findBooksByIsbn(isbn: string, signal?: AbortSignal): Promise<IsbnLookupBook[]> {
  const { data } = await apiClient.get<IsbnLookupBook[]>(`/books/isbn/${encodeURIComponent(isbn)}`, {
    params: { include_incomplete: true },
    signal,
  });
  return data;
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

export function searchBooksOptions(query: string) {
  const term = query.trim();

  return queryOptions({
    queryKey: ['books', 'search', term],
    queryFn: ({ signal }) => searchBooks(term, signal),
    enabled: term.length > 0 && term.length <= 300,
    networkMode: 'always',
    retry: false,
  });
}

export function useSearchBooks(query: string) {
  return useQuery(searchBooksOptions(query));
}


