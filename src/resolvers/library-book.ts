import type { FieldErrors, Resolver } from 'react-hook-form';

import type { BookInput } from '@/api/books';
import { libraryBookSchema, type LibraryBookFields } from '@/schemas/library-book';

const fieldNames = libraryBookSchema.keyof();

export const libraryBookResolver: Resolver<LibraryBookFields, unknown, BookInput> = (values) => {
  const result = libraryBookSchema.safeParse(values);
  if (result.success) return { values: result.data, errors: {} };

  const errors: FieldErrors<LibraryBookFields> = {};
  for (const issue of result.error.issues) {
    const field = fieldNames.safeParse(issue.path[0]);
    if (field.success && !errors[field.data]) {
      errors[field.data] = { type: issue.code, message: issue.message };
    }
  }
  return { values: {}, errors };
};
