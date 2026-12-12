import { z } from 'zod';

import { isIsbn, normalizeIsbn } from '../utils/isbn';

export const bookPageCountSchema = z.string().trim()
  .regex(/^[0-9]+$/, { error: 'Ingresa un número entero de páginas.' })
  .transform(Number).pipe(z.number().int().min(1, { error: 'Ingresa al menos una página.' })
    .max(2147483647, { error: 'El número de páginas es demasiado grande.' }));

export const libraryBookSchema = z.object({
  title: z.string().trim().min(1, { error: 'Ingresa el título.' }),
  authors: z.string().trim().min(1, { error: 'Ingresa el autor o los autores.' }),
  total_pages: bookPageCountSchema,
  format: z.enum(['physical', 'ebook', 'audiobook']),
  isbn: z.string().transform(normalizeIsbn)
    .refine((value) => !value || isIsbn(value), { error: 'Ingresa un ISBN-10 o ISBN-13 válido.' })
    .transform((value) => value || null),
  cover_url: z.string().trim()
    .refine((value) => !value || (/^https?:\/\/[^\s]+$/.test(value) && z.url().safeParse(value).success), {
      error: 'Ingresa una URL de portada que empiece por http:// o https://.',
    })
    .transform((value) => value || null),
});

export type LibraryBookFields = z.input<typeof libraryBookSchema>;
