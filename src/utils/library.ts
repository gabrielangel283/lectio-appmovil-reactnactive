import type { BookFormat, UserBook, UserBookStatus } from '@/api';

export type LibraryFilter = 'all' | UserBookStatus;
export type LibraryRatingFilter = 'all' | 'unrated' | 1 | 2 | 3 | 4 | 5;

export const libraryFilters: { value: LibraryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'want_to_read', label: 'Por leer' },
  { value: 'reading', label: 'Leyendo' },
  { value: 'finished', label: 'Leídos' },
  { value: 'abandoned', label: 'Abandonados' },
];

export const libraryRatingFilters: { value: LibraryRatingFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 5, label: '5 estrellas' },
  { value: 4, label: '4 estrellas' },
  { value: 3, label: '3 estrellas' },
  { value: 2, label: '2 estrellas' },
  { value: 1, label: '1 estrella' },
  { value: 'unrated', label: 'Sin puntuar' },
];

export type LibraryRouteParams = {
  estado?: string | string[];
  puntuacion?: string | string[];
  q?: string | string[];
};

export function parseLibraryFilters({ estado, puntuacion, q }: LibraryRouteParams) {
  return {
    status: libraryFilters.find(({ value }) => value === estado)?.value ?? 'all',
    rating: libraryRatingFilters.find(({ value }) => String(value) === puntuacion)?.value ?? 'all',
    query: typeof q === 'string' ? q : '',
  };
}

export function libraryHref(status: LibraryFilter = 'all', rating: LibraryRatingFilter = 'all') {
  return { pathname: '/biblioteca', params: { estado: status, puntuacion: String(rating), q: '' } } as const;
}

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

export function filterLibrary(
  books: readonly UserBook[], query: string, status: LibraryFilter, rating: LibraryRatingFilter = 'all',
): UserBook[] {
  const term = normalizeSearch(query);
  const selectedRating = rating === 'unrated' ? null : rating;
  return books.filter((entry) =>
    (status === 'all' || entry.status === status) &&
    (selectedRating === 'all' || entry.rating === selectedRating) &&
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
