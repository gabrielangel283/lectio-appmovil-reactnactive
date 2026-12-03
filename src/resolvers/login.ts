import type { FieldErrors, Resolver } from 'react-hook-form';

import { loginSchema, type LoginCredentials } from '@/schemas';

export const loginResolver: Resolver<LoginCredentials> = (values) => {
  const result = loginSchema.safeParse(values);
  if (result.success) return { values: result.data, errors: {} };

  const errors: FieldErrors<LoginCredentials> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if ((field === 'email' || field === 'password') && !errors[field]) {
      errors[field] = { type: issue.code, message: issue.message };
    }
  }
  return { values: {}, errors };
};
