import { expect, test, vi } from 'vitest';

import { findBooksByIsbn, type IsbnLookupBook } from '@/api/books';
import { addLibraryBook } from '@/api/library';
import { bookPageCountSchema } from '@/schemas/library-book';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/api/client', () => ({ apiClient: http }));

test.each(['', '0', '-5', '1.5', '1e2', '2147483648'])(
  'rechaza un número de páginas inválido (%j)',
  (value) => expect(bookPageCountSchema.safeParse(value).success).toBe(false),
);

test('la app solicita fichas incompletas y guarda la edición con las páginas confirmadas', async () => {
  const book = {
    isbn: '9780306406157',
    title: 'El libro escaneado',
    authors: 'Ana Díaz',
    cover_url: 'https://covers.openlibrary.org/b/id/1-M.jpg',
    format: 'physical',
    external_id: null,
    total_pages: null,
  } satisfies IsbnLookupBook;
  http.get.mockResolvedValueOnce({ data: [book] });
  http.post.mockResolvedValueOnce({ data: {} });
  const signal = new AbortController().signal;

  const [result] = await findBooksByIsbn(book.isbn, signal);
  expect(http.get).toHaveBeenCalledWith(`/books/isbn/${book.isbn}`, {
    params: { include_incomplete: true }, signal,
  });
  expect(result).toEqual(book);

  const totalPages = bookPageCountSchema.parse(' 162 ');
  await addLibraryBook({ source: 'catalog', book: { ...result, total_pages: totalPages }, pagesEnteredManually: true }, 'test-token');
  expect(http.post).toHaveBeenCalledWith('/library/', { book: { ...book, total_pages: 162 }, pages_entered_manually: true }, {
    headers: { Authorization: 'Bearer test-token' },
  });
});
