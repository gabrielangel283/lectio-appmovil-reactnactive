import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';

import { searchBooks, searchBooksOptions, type ExternalBook } from '@/api/books';
import { addLibraryBook } from '@/api/library';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('@/api/client', () => ({ apiClient: { get: mocks.get, post: mocks.post } }));

const firstBook: ExternalBook = {
  title: 'El siciliano', authors: 'Mario Puzo', isbn: '9789585566729',
  external_id: 'google:one', total_pages: 512, format: 'physical', cover_url: null,
};
const otherEdition: ExternalBook = {
  ...firstBook, isbn: '9780306406157', external_id: 'google:two', total_pages: 480,
};

beforeEach(() => vi.resetAllMocks());

test.each(['El siciliano', 'Mario Puzo'])('envía la búsqueda de %s y devuelve las coincidencias', async (term) => {
  const signal = new AbortController().signal;
  mocks.get.mockResolvedValueOnce({ data: [firstBook, otherEdition] });

  await expect(searchBooks(` ${term} `, signal)).resolves.toEqual([firstBook, otherEdition]);
  expect(mocks.get).toHaveBeenCalledWith('/books/search', { params: { q: term }, signal });
});

test('cancela la consulta anterior y conserva las coincidencias del término nuevo', async () => {
  const client = new QueryClient();
  let finishOldRequest!: (response: { data: ExternalBook[] }) => void;
  const oldResponse = new Promise<{ data: ExternalBook[] }>((resolve) => { finishOldRequest = resolve; });
  mocks.get.mockReturnValueOnce(oldResponse).mockResolvedValueOnce({ data: [firstBook, otherEdition] });

  const observer = new QueryObserver(client, searchBooksOptions('El siciliano'));
  const unsubscribe = observer.subscribe(() => {});
  try {
    const { signal } = mocks.get.mock.calls[0][1];
    observer.setOptions(searchBooksOptions(''));
    expect(signal.aborted).toBe(true);
    expect(mocks.get).toHaveBeenCalledTimes(1);

    observer.setOptions(searchBooksOptions('Mario Puzo'));
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toEqual([firstBook, otherEdition]));
    finishOldRequest({ data: [firstBook] });
    await oldResponse;
    expect(observer.getCurrentResult().data).toEqual([firstBook, otherEdition]);
  } finally {
    unsubscribe();
    client.clear();
  }
});

test('confirma la ficha elegida con su propio ISBN', async () => {
  mocks.get.mockResolvedValueOnce({ data: [otherEdition] });
  mocks.post.mockResolvedValueOnce({ data: {} });

  const [selectedBook] = await searchBooks('El siciliano');
  await addLibraryBook({ source: 'catalog', book: selectedBook }, 'test-token');

  expect(mocks.post).toHaveBeenCalledWith('/library/', { book: otherEdition }, {
    headers: { Authorization: 'Bearer test-token' },
  });
});
