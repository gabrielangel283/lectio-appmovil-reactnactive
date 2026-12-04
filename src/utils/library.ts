import type { BookFormat, UserBook, UserBookStatus } from '@/api';

export type LibraryFilter = 'all' | UserBookStatus;

export const libraryFilters: { value: LibraryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'want_to_read', label: 'Por leer' },
  { value: 'reading', label: 'Leyendo' },
  { value: 'finished', label: 'Leídos' },
  { value: 'abandoned', label: 'Abandonados' },
];

export const statusLabels: Record<UserBookStatus, string> = {
  want_to_read: 'Por leer',
  reading: 'Leyendo',
  finished: 'Leído',
  abandoned: 'Abandonado',
};

export const formatLabels: Record<BookFormat, string> = {
  physical: 'Físico',
  ebook: 'Ebook',
  audiobook: 'Audiolibro',
};

function normalizeSearch(value: string): string {
  return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
}

export function filterLibrary(books: readonly UserBook[], query: string, status: LibraryFilter): UserBook[] {
  const term = normalizeSearch(query);
  return books.filter((entry) =>
    (status === 'all' || entry.status === status) &&
    (!term || [entry.book.title, entry.book.authors, entry.book.isbn ?? '']
      .some((value) => normalizeSearch(value).includes(term))),
  );
}

export function parseUserBookId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isInteger(id) && id <= 2147483647 ? id : null;
}

const dateFormat = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

export function formatReadingDate(value: string | null): string {
  if (!value) return 'Sin registrar';
  // Las fechas de lectura no tienen hora: UTC evita moverlas al día anterior en Perú.
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? 'Sin registrar' : dateFormat.format(date);
}
