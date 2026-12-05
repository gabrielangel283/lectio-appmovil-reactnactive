import { expect, test } from 'vitest';

import type { UserBook } from '@/api/user';
import { filterLibrary, formatReadingDate, libraryHref, parseLibraryFilters, parseUserBookId } from '@/utils/library';

function makeEntry(id: number, status: UserBook['status'], book: Pick<UserBook['book'], 'id' | 'title' | 'authors' | 'isbn'>): UserBook {
  return {
    id, status,
    book: { ...book, format: 'physical', total_pages: 240, cover_url: null, external_id: null, is_custom: false, created_at: '2026-12-01' },
    current_page: 0,
    progress_percent: 0,
    rating: null,
    review: null,
    started_at: null,
    finished_at: null,
    updated_at: '2026-12-04',
  };
}

// El orden representa updated_at DESC: el filtro debe conservarlo.
const books = [
  makeEntry(20, 'reading', { id: 1, title: 'Cien años de soledad', authors: 'Gabriel García Márquez', isbn: '9780307474728' }),
  makeEntry(19, 'finished', { id: 2, title: 'El amor en los tiempos del cólera', authors: 'Gabriel García Márquez', isbn: null }),
  makeEntry(18, 'want_to_read', { id: 3, title: 'La ciudad y los perros', authors: 'Mario Vargas Llosa', isbn: '9788420471787' }),
  makeEntry(17, 'abandoned', { id: 4, title: 'Otra historia', authors: 'Otra autora', isbn: null }),
];
const ids = (entries: readonly UserBook[]) => entries.map((entry) => entry.id);

const ratedBooks = [
  { ...books[0], rating: 5 },
  { ...books[1], rating: 4 },
  books[2],
  { ...books[3], rating: 4 },
];

test('buscar por título ignora mayúsculas, tildes y espacios exteriores', () => {
  expect(ids(filterLibrary(books, '  CIEN ANOS  ', 'all'))).toStrictEqual([20]);
  expect(ids(filterLibrary(books, 'CO\u0301LERA', 'all'))).toStrictEqual([19]);
});

test('buscar por autor conserva el orden y se combina con el estado', () => {
  expect(ids(filterLibrary(books, 'garcia marquez', 'all'))).toStrictEqual([20, 19]);
  expect(ids(filterLibrary(books, 'garcia marquez', 'finished'))).toStrictEqual([19]);
  expect(filterLibrary(books, 'garcia marquez', 'want_to_read')).toStrictEqual([]);
});

test('buscar por ISBN permite coincidencias parciales y libros sin ISBN', () => {
  expect(ids(filterLibrary(books, ' 7474728 ', 'all'))).toStrictEqual([20]);
  expect(filterLibrary(books, '999999', 'all')).toStrictEqual([]);
});

test('búsqueda vacía devuelve todos o solo el estado elegido sin modificar el origen', () => {
  expect(ids(filterLibrary(books, '   ', 'all'))).toStrictEqual([20, 19, 18, 17]);
  for (const entry of books) {
    expect(ids(filterLibrary(books, '', entry.status))).toStrictEqual([entry.id]);
  }
  expect(ids(books)).toStrictEqual([20, 19, 18, 17]);
  expect(filterLibrary([], '', 'all')).toStrictEqual([]);
});

test('no devuelve coincidencias para un término desconocido', () => {
  expect(filterLibrary(books, 'desconocido', 'all')).toStrictEqual([]);
});

test('filtra por puntuación exacta, distingue los libros sin puntuar y conserva el orden', () => {
  expect(ids(filterLibrary(ratedBooks, '', 'all', 4))).toStrictEqual([19, 17]);
  expect(ids(filterLibrary(ratedBooks, '', 'all', 5))).toStrictEqual([20]);
  expect(filterLibrary(ratedBooks, '', 'all', 1)).toStrictEqual([]);
  expect(ids(filterLibrary(ratedBooks, '', 'all', 'unrated'))).toStrictEqual([18]);
  expect(ids(filterLibrary(ratedBooks, '', 'all', 'all'))).toStrictEqual([20, 19, 18, 17]);
});

test('combina puntuación, estado y búsqueda, incluida la opción sin puntuar', () => {
  expect(ids(filterLibrary(ratedBooks, 'garcia marquez', 'finished', 4))).toStrictEqual([19]);
  expect(filterLibrary(ratedBooks, 'garcia marquez', 'reading', 4)).toStrictEqual([]);
  expect(filterLibrary(ratedBooks, 'garcia marquez', 'abandoned', 4)).toStrictEqual([]);
  expect(ids(filterLibrary(ratedBooks, 'vargas llosa', 'want_to_read', 'unrated'))).toStrictEqual([18]);
  expect(filterLibrary(ratedBooks, 'garcia marquez', 'finished', 'unrated')).toStrictEqual([]);
});

test('los filtros de la ruta validan parámetros inesperados y conservan una búsqueda válida', () => {
  expect(parseLibraryFilters({ estado: 'finished', puntuacion: '5', q: 'García Márquez' }))
    .toStrictEqual({ status: 'finished', rating: 5, query: 'García Márquez' });
  expect(parseLibraryFilters({ estado: ['reading', 'finished'], puntuacion: '5.0', q: ['cien'] }))
    .toStrictEqual({ status: 'all', rating: 'all', query: '' });
  expect(parseLibraryFilters({ estado: 'inválido', puntuacion: 'unrated' }))
    .toStrictEqual({ status: 'all', rating: 'unrated', query: '' });
});

test('los accesos de Inicio reemplazan la búsqueda y los filtros anteriores', () => {
  const previous = { estado: 'abandoned', puntuacion: '1', q: 'otra historia' };
  const selections = [
    { href: libraryHref(), expected: [20, 19, 18, 17] },
    { href: libraryHref('finished'), expected: [19] },
    { href: libraryHref('want_to_read'), expected: [18] },
    { href: libraryHref('all', 5), expected: [20] },
  ];
  for (const { href, expected } of selections) {
    const { query, status, rating } = parseLibraryFilters({ ...previous, ...href.params });
    expect(href.pathname).toBe('/biblioteca');
    expect(ids(filterLibrary(ratedBooks, query, status, rating))).toStrictEqual(expected);
  }
});

test('el identificador de la relación admite solo enteros positivos int32', () => {
  expect(parseUserBookId('20')).toBe(20);
  expect(parseUserBookId('2147483647')).toBe(2147483647);
  for (const value of [undefined, [], ['20'], '', '0', '-1', '1.5', '1e2', ' 20', '20abc', '2147483648']) {
    expect(parseUserBookId(value)).toBe(null);
  }
});

test('fechas de lectura conservan el día y explicitan los datos ausentes', () => {
  expect(formatReadingDate('2026-12-04')).toBe('4 de diciembre de 2026');
  expect(formatReadingDate(null)).toBe('Sin registrar');
  expect(formatReadingDate('invalida')).toBe('Sin registrar');
});
